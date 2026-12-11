const jwt = require("jsonwebtoken");
const env = require("../config/env");
const { User } = require("../models");

const auth = (role) => {
  return async (req, res, next) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ success: false, message: "Không được phép truy cập" });
      }

      const token = authHeader.split(" ")[1];
      const decoded = jwt.verify(token, env.app.jwtSecret);

      const user = await User.findByPk(decoded.id);
      if (!user) {
        return res.status(401).json({ success: false, message: "Không tìm thấy người dùng" });
      }
      if (!user.isActive) {
        return res.status(403).json({ success: false, message: "Tài khoản đã bị vô hiệu hóa" });
      }

      const roleLevel = { user: 1, admin: 2 };
      if (!roleLevel[user.role]) {
        return res.status(403).json({ success: false, message: "Vai trò không hợp lệ" });
      }

      if (role) {
        if (!roleLevel[role] || roleLevel[user.role] < roleLevel[role]) {
          return res.status(403).json({ success: false, message: "Bị từ chối truy cập - Không đủ quyền" });
        }
      }

      req.user = user;
      next();
    } catch (error) {
      return res.status(401).json({ success: false, message: "Token không hợp lệ" });
    }
  };
};

module.exports = auth;
