const { SensorData, Device, sequelize } = require("../models");
const { Op, QueryTypes } = require("sequelize");
const asyncHandler = require("../utils/asyncHandler");
const { ErrorTypes } = require("../utils/appError");
const { downsampleSensorRows } = require("../utils/sensorChartDownsampling");

const getSensorData = asyncHandler(async (req, res) => {
  const limit    = Math.min(Number(req.query.limit || 24), 200);
  const dataType = req.query.dataType;
  const deviceId = req.query.deviceId;
  const from     = req.query.from; // ISO date string
  const to       = req.query.to;
  const hours    = Number(req.query.hours);
  // Số điểm tối đa trả về cho mỗi thiết bị khi lọc theo khoảng thời gian
  const points   = Math.min(Math.max(Number(req.query.points) || 150, 10), 300);

  const where = {};
  const isAdmin = req.user?.role === "admin";
  const accessibleDeviceIds = req.accessibleDeviceIds || [];
  if (!isAdmin) {
    if (accessibleDeviceIds.length === 0) {
      return res.json({ success: true, data: [] });
    }
    where.deviceId = { [Op.in]: accessibleDeviceIds };
  }
  if (dataType)  where.dataType  = dataType;

  if (deviceId) {
    where.deviceId = isAdmin
      ? deviceId
      : { [Op.and]: [deviceId, { [Op.in]: accessibleDeviceIds }] };
  }

  // Xác định khoảng thời gian: ưu tiên from/to, sau đó tới hours (số giờ gần đây)
  const toDate = to ? new Date(to) : null;
  let fromDate = from ? new Date(from) : null;
  if (!fromDate && Number.isFinite(hours) && hours > 0) {
    fromDate = new Date(Date.now() - hours * 3600 * 1000);
  }

  const hasRange = Boolean(fromDate || toDate);

  if (!hasRange) {
    // Không truyền khoảng thời gian → giữ hành vi cũ: lấy limit bản ghi mới nhất
    const sensorData = await SensorData.findAll({
      where,
      include: [{ model: Device, as: "device" }],
      order: [["receivedAt", "DESC"]],
      limit
    });

    // Đảo mảng để trả về theo thứ tự tăng dần (cũ → mới) – đúng thứ tự vẽ chart
    return res.json({
      success: true,
      data: sensorData.reverse()
    });
  }

  if (fromDate || toDate) {
    where.receivedAt = {};
    if (fromDate) where.receivedAt[Op.gte] = fromDate;
    if (toDate)   where.receivedAt[Op.lte] = toDate;
  }

  // Gom dữ liệu thô thành mẫu 10 giây. Với các chỉ số có thể tăng vọt rồi giảm
  // ngay (gas, smoke) thì lấy MAX để giữ lại đỉnh, các chỉ số còn lại lấy AVG.
  const startMs = (fromDate || toDate).getTime();
  const endMs   = (toDate || new Date()).getTime();
  const bucketSeconds = Math.max(1, Math.ceil((endMs - startMs) / 1000 / points));
  const rangeSeconds = Math.max(1, Math.round((endMs - startMs) / 1000));
  // Khung xem 1 phút cần độ phân giải 5 giây (1 nốt / 5s), nên micro-bucket
  // co lại theo bucketSeconds khi khoảng xem ngắn; các khung dài giữ 10s.
  const microBucketSeconds = Math.max(1, Math.min(10, bucketSeconds));
  const endDate = toDate || new Date();
  const rangeStart = fromDate || new Date(endDate.getTime() - bucketSeconds * points * 1000);
  const filters = ["received_at >= :fromDate", "received_at <= :toDate"];
  const replacements = {
    fromDate: rangeStart,
    toDate: endDate,
    dataType,
    deviceId: deviceId ? Number(deviceId) : null,
    accessibleDeviceIds,
    microBucketSeconds
  };

  if (dataType) filters.push("data_type = :dataType");
  if (deviceId) filters.push("device_id = :deviceId");
  if (!isAdmin) filters.push("device_id IN (:accessibleDeviceIds)");

  const rows = await sequelize.query(`
    SELECT
      device_id AS deviceId,
      data_type AS dataType,
      MAX(unit) AS unit,
      FLOOR(UNIX_TIMESTAMP(received_at) / :microBucketSeconds) * :microBucketSeconds AS timestamp,
      CASE WHEN data_type IN ('gas', 'smoke')
        THEN MAX(data_value)
        ELSE AVG(data_value)
      END AS dataValue,
      COUNT(*) AS sampleCount
    FROM sensor_data
    WHERE ${filters.join(" AND ")}
    GROUP BY
      device_id,
      data_type,
      FLOOR(UNIX_TIMESTAMP(received_at) / :microBucketSeconds) * :microBucketSeconds
    ORDER BY device_id ASC, data_type ASC, timestamp ASC
  `, {
    replacements,
    type: QueryTypes.SELECT
  });

  const data = downsampleSensorRows(rows, bucketSeconds, {
    preserveChanges: bucketSeconds > 60,
    // Từ 15 phút trở lên, gas/smoke dùng logic 7 tình huống để giữ giá trị hợp lý.
    smartGas: rangeSeconds >= 900
  });

  res.json({
    success: true,
    data
  });
});

const getLatestSensorData = asyncHandler(async (req, res) => {
  const deviceId = req.params.deviceId;
  const dataType = req.query.dataType;

  const where = { deviceId };
  if (dataType) {
    where.dataType = dataType;
  }

  const latestData = await SensorData.findOne({
    where,
    include: [
      {
        model: Device,
        as: "device"
      }
    ],
    order: [["receivedAt", "DESC"]]
  });

  if (!latestData) {
    return res.status(404).json({ 
      success: false, 
      message: "Không tìm thấy dữ liệu cảm biến" 
    });
  }

  res.json({
    success: true,
    data: latestData
  });
});

const getDeviceSensorSummary = asyncHandler(async (req, res) => {
  const hours = req.query.hours === undefined ? 24 : Number(req.query.hours);
  if (!Number.isFinite(hours) || hours <= 0 || hours > 168) {
    throw ErrorTypes.BadRequest("Khoảng thời gian phải lớn hơn 0 và không vượt quá 7 ngày");
  }

  const device = await Device.findByPk(req.params.id);
  if (!device) {
    throw ErrorTypes.NotFound("Thiết bị");
  }

  const endAt = new Date();
  const where = {
    deviceId: req.params.id,
    receivedAt: {
      [Op.gte]: new Date(endAt.getTime() - hours * 60 * 60 * 1000),
      [Op.lte]: endAt
    }
  };
  const aggregates = await SensorData.findAll({
    where,
    attributes: [
      "dataType",
      [sequelize.fn("AVG", sequelize.col("data_value")), "average"],
      [sequelize.fn("MIN", sequelize.col("data_value")), "minimum"],
      [sequelize.fn("MAX", sequelize.col("data_value")), "maximum"],
      [sequelize.fn("COUNT", sequelize.col("id")), "count"],
      [sequelize.fn("MAX", sequelize.col("unit")), "unit"]
    ],
    group: ["dataType"],
    raw: true
  });

  const stats = await Promise.all(aggregates.map(async (aggregate) => {
    const [minimumRecord, maximumRecord] = await Promise.all([
      SensorData.findOne({
        where: { ...where, dataType: aggregate.dataType, dataValue: aggregate.minimum },
        order: [["receivedAt", "ASC"]]
      }),
      SensorData.findOne({
        where: { ...where, dataType: aggregate.dataType, dataValue: aggregate.maximum },
        order: [["receivedAt", "ASC"]]
      })
    ]);

    return {
      dataType: aggregate.dataType,
      unit: aggregate.unit,
      count: Number(aggregate.count),
      average: Number(aggregate.average),
      minimum: Number(aggregate.minimum),
      minimumAt: minimumRecord?.receivedAt || null,
      maximum: Number(aggregate.maximum),
      maximumAt: maximumRecord?.receivedAt || null
    };
  }));

  res.json({ success: true, data: stats });
});

const createSensorData = asyncHandler(async (req, res) => {
  const { deviceId, dataType, dataValue, unit } = req.body;

  const device = await Device.findByPk(deviceId);
  if (!device) {
    return res.status(404).json({ 
      success: false, 
      message: "Không tìm thấy thiết bị" 
    });
  }


  const sensorData = await SensorData.create({
    deviceId,
    dataType,
    dataValue,
    unit
  });

  res.status(201).json({
    success: true,
    data: sensorData
  });
});

module.exports = {
  getSensorData,
  getLatestSensorData,
  getDeviceSensorSummary,
  createSensorData
};
