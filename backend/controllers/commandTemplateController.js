const { CommandTemplate } = require("../models");
const asyncHandler = require("../utils/asyncHandler");

// Danh sách mẫu lệnh điều khiển (dùng cho Rules/Schedules)
const getCommandTemplates = asyncHandler(async (req, res) => {
  const where = { isActive: true };
  if (req.query.deviceType) {
    where.deviceType = req.query.deviceType;
  }

  const templates = await CommandTemplate.findAll({
    where,
    order: [["name", "ASC"]]
  });

  res.json({ success: true, data: templates });
});

module.exports = {
  getCommandTemplates
};
