const { SensorData, Device, sequelize, UserDevicePermission } = require("../models");
const { Op } = require("sequelize");
const asyncHandler = require("../utils/asyncHandler");
const { ErrorTypes } = require("../utils/appError");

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
  if (dataType)  where.dataType  = dataType;

  // Admin xem tất cả dữ liệu; Operator chỉ xem dữ liệu thiết bị được cấp quyền
  let allowedDeviceIds = null;
  if (req.user && req.user.role !== 'admin') {
    const permissions = await UserDevicePermission.findAll({
      where: { userId: req.user.id },
      attributes: ['deviceId']
    });
    allowedDeviceIds = permissions.map(p => p.deviceId);

    if (allowedDeviceIds.length === 0) {
      return res.json({
        success: true,
        data: []
      });
    }

    if (deviceId) {
      if (!allowedDeviceIds.includes(Number(deviceId)) && !allowedDeviceIds.includes(deviceId)) {
        return res.json({ success: true, data: [] });
      }
      where.deviceId = deviceId;
    } else {
      where.deviceId = {
        [Op.in]: allowedDeviceIds
      };
    }
  } else {
    if (deviceId)  where.deviceId  = deviceId;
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

  // Có khoảng thời gian → gộp (downsample) theo bucket để giới hạn số điểm vẽ chart.
  // Dữ liệu telemetry dày (~5s/lần) nên nếu trả hết bản ghi thô thì chart quá nặng
  // và mọi mốc thời gian sẽ gần như giống nhau.
  const startMs = (fromDate || toDate).getTime();
  const endMs   = (toDate || new Date()).getTime();
  const bucketSeconds = Math.max(1, Math.ceil((endMs - startMs) / 1000 / points));

  const bucketExpr = sequelize.literal(`FLOOR(UNIX_TIMESTAMP(received_at) / ${bucketSeconds})`);

  const rows = await SensorData.findAll({
    where,
    attributes: [
      ["device_id", "deviceId"],
      ["data_type", "dataType"],
      [bucketExpr, "bucket"],
      [sequelize.fn("AVG", sequelize.col("data_value")), "dataValue"],
      [sequelize.fn("MAX", sequelize.col("unit")), "unit"]
    ],
    group: ["device_id", "data_type", bucketExpr],
    order: [
      [sequelize.literal("device_id"), "ASC"],
      [sequelize.literal("bucket"), "ASC"]
    ],
    raw: true
  });

  // Mỗi bucket bắt đầu tại bucket * bucketSeconds (theo epoch) → dùng làm mốc thời gian
  // để các thiết bị luôn khớp trục thời gian với nhau.
  const data = rows.map((row) => ({
    deviceId: row.deviceId,
    dataType: row.dataType,
    dataValue: row.dataValue,
    unit: row.unit,
    receivedAt: new Date(Number(row.bucket) * bucketSeconds * 1000)
  }));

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
  const hours = Number(req.query.hours || 24);
  if (![1, 24].includes(hours)) {
    throw ErrorTypes.BadRequest("Khoảng thời gian chỉ có thể là 1 hoặc 24 giờ");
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

  if (req.user.role !== "admin") {
    const permission = await UserDevicePermission.findOne({
      where: {
        userId: req.user.id,
        deviceId,
        permission: "control"
      }
    });

    if (!permission) {
      throw ErrorTypes.Forbidden();
    }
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
