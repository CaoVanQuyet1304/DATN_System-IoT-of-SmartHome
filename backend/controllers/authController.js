const jwt = require("jsonwebtoken");
const { User, AuditLog } = require("../models");
const env = require("../config/env");
const asyncHandler = require("../utils/asyncHandler");

/**
 * Đăng nhập
 * POST /api/auth/login
 * Body: { email, password }
 */
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  // Kiểm tra input
  if (!email && !password) {
    return res.status(400).json({ 
      success: false, 
      message: "Vui lòng nhập email và mật khẩu" 
    });
  }

  if (!email) {
    return res.status(400).json({ 
      success: false, 
      message: "Vui lòng nhập email" 
    });
  }

  if (!password) {
    return res.status(400).json({ 
      success: false, 
      message: "Vui lòng nhập mật khẩu" 
    });
  }

  // Kiểm tra định dạng email
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return res.status(400).json({ 
      success: false, 
      message: "Email không hợp lệ, vui lòng kiểm tra lại" 
    });
  }

  if (password.length < 6) {
    return res.status(400).json({ 
      success: false, 
      message: "Mật khẩu phải có ít nhất 6 ký tự" 
    });
  }

  // Tìm user bằng email
  const userInstance = await User.findOne({ where: { email } });

  if (!userInstance) {
    return res.status(401).json({
      success: false,
      message: "Email chưa được đăng ký trong hệ thống"
    });
  }

  // Kiểm tra trạng thái user
  if (userInstance.isActive === false || userInstance.dataValues?.is_active === 0) {
    return res.status(403).json({
      success: false,
      message: "Tài khoản đã bị vô hiệu hóa"
    });
  }

  // So sánh password
  let isPasswordValid = false;
  try {
    isPasswordValid = await userInstance.comparePassword(password);
  } catch (error) {
    console.error("Password comparison error:", error);
    return res.status(500).json({ success: false, message: "Lỗi xác thực, vui lòng thử lại" });
  }

  if (!isPasswordValid) {
    return res.status(401).json({
      success: false,
      message: "Mật khẩu không đúng, vui lòng thử lại"
    });
  }

  const user = userInstance.toJSON();

  // Cập nhật thời gian và IP đăng nhập
  try {
    await userInstance.update({
      lastLoginAt: new Date(),
      lastLoginIp: req.ip
    });
  } catch (err) {
    console.error("Error updating last login:", err.message);
  }

  // Tạo JWT token
  try {
    const token = jwt.sign(
      { 
        id: user.id, 
        email: user.email,
        role: user.role 
      }, 
      env.app.jwtSecret, 
      { expiresIn: "24h" }
    );

    // Audit log - login successful
    if (AuditLog) {
      try {
        await AuditLog.create({
          userId: user.id,
          action: "login",
          resourceType: "user",
          resourceId: String(user.id),
          details: { email: user.email, fullName: user.full_name || user.fullName },
          ipAddress: req.ip
        });
        console.log(`[AuditLog] User login: ${user.email}`);
      } catch (err) {
        console.error("[AuditLog] Error creating login log:", err.message);
      }
    }

    res.json({
      success: true,
      message: "Đăng nhập thành công",
      data: {
        token,
        user: {
          id: user.id,
          email: user.email,
          fullName: user.full_name || user.fullName,
          role: user.role
        }
      }
    });
  } catch (error) {
    console.error("Token generation error:", error);
    return res.status(500).json({ 
      success: false, 
      message: "Lỗi tạo token, vui lòng thử lại" 
    });
  }
});

/**
 * Đăng ký
 * POST /api/auth/register
 * Body: { email, password, fullName }
 */
const register = asyncHandler(async (req, res) => {
  const { email, password, fullName } = req.body;

  // Kiểm tra input chi tiết từng trường
  const missingFields = [];
  if (!email) missingFields.push("email");
  if (!password) missingFields.push("mật khẩu");
  if (!fullName) missingFields.push("họ tên");

  if (missingFields.length > 0) {
    return res.status(400).json({ 
      success: false, 
      message: `Vui lòng nhập ${missingFields.join(", ")}` 
    });
  }

  // Kiểm tra định dạng email
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return res.status(400).json({ 
      success: false, 
      message: "Email không hợp lệ, vui lòng kiểm tra lại" 
    });
  }

  // Kiểm tra độ dài password
  if (password.length < 6) {
    return res.status(400).json({ 
      success: false, 
      message: "Mật khẩu phải có ít nhất 6 ký tự" 
    });
  }

  // Kiểm tra độ dài fullName
  if (fullName.length < 2) {
    return res.status(400).json({ 
      success: false, 
      message: "Họ tên phải có ít nhất 2 ký tự" 
    });
  }

  if (fullName.length > 100) {
    return res.status(400).json({ 
      success: false, 
      message: "Họ tên không được vượt quá 100 ký tự" 
    });
  }

  // Kiểm tra email đã tồn tại
  const existingEmail = await User.findOne({ 
    where: { email },
    raw: true 
  });

  if (existingEmail) {
    return res.status(409).json({ 
      success: false, 
      message: "Email đã được sử dụng, vui lòng chọn email khác" 
    });
  }

  // Tạo user mới
  try {
    const newUser = await User.create({
      email,
      password,
      full_name: fullName,
      fullName: fullName,
      role: "operator",
      is_active: 1
    });

    res.status(201).json({
      success: true,
      message: "Đăng ký tài khoản thành công, vui lòng đăng nhập"
    });

    console.log(`New user registered: ${email}`);
  } catch (error) {
    console.error("Registration error:", error);
    return res.status(500).json({ 
      success: false, 
      message: "Lỗi đăng ký, vui lòng thử lại" 
    });
  }
});

/**
 * Lấy profile người dùng
 * GET /api/auth/profile
 */
const getProfile = asyncHandler(async (req, res) => {
  const user = await User.findByPk(req.user.id, {
    attributes: { exclude: ['password'] }
  });

  if (!user) {
    return res.status(404).json({ 
      success: false, 
      message: "Người dùng không tìm thấy" 
    });
  }

  res.json({
    success: true,
    data: {
      id: user.id,
      email: user.email,
      fullName: user.full_name || user.fullName,
      role: user.role,
      isActive: user.is_active || user.isActive,
      createdAt: user.created_at || user.createdAt,
      lastLoginAt: user.last_login_at || user.lastLoginAt,
      lastLoginIP: user.last_login_ip || user.lastLoginIp
    }
  });
});

/**
 * Cập nhật profile người dùng
 * PUT /api/auth/profile
 */
const updateProfile = asyncHandler(async (req, res) => {
  const { fullName } = req.body;
  const userId = req.user.id;

  if (!fullName || fullName.length < 2) {
    return res.status(400).json({
      success: false,
      message: "Họ tên phải có ít nhất 2 ký tự"
    });
  }

  if (fullName.length > 100) {
    return res.status(400).json({
      success: false,
      message: "Họ tên không được vượt quá 100 ký tự"
    });
  }

  const user = await User.findByPk(userId);
  if (!user) {
    return res.status(404).json({
      success: false,
      message: "Người dùng không tìm thấy"
    });
  }

  await user.update({
    full_name: fullName,
    fullName: fullName
  });

  res.json({
    success: true,
    message: "Cập nhật thông tin thành công",
    data: {
      id: user.id,
      email: user.email,
      fullName: user.full_name || user.fullName,
      role: user.role
    }
  });
});

/**
 * Đổi mật khẩu
 * POST /api/auth/change-password
 */
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const userId = req.user.id;

  // Kiểm tra input
  if (!currentPassword || !newPassword) {
    return res.status(400).json({
      success: false,
      message: "Vui lòng nhập mật khẩu hiện tại và mật khẩu mới"
    });
  }

  // Kiểm tra độ dài mật khẩu mới
  if (newPassword.length < 8) {
    return res.status(400).json({
      success: false,
      message: "Mật khẩu mới phải có ít nhất 8 ký tự"
    });
  }

  const user = await User.findByPk(userId);
  if (!user) {
    return res.status(404).json({
      success: false,
      message: "Người dùng không tìm thấy"
    });
  }

  // Kiểm tra mật khẩu hiện tại
  const isPasswordValid = await user.comparePassword(currentPassword);
  if (!isPasswordValid) {
    return res.status(401).json({
      success: false,
      message: "Mật khẩu hiện tại không đúng"
    });
  }

  // Cập nhật mật khẩu mới
  await user.update({ password: newPassword });

  // Audit log - password changed
  if (AuditLog && req.user) {
    try {
      await AuditLog.create({
        userId: req.user.id,
        action: "password_changed",
        resourceType: "user",
        resourceId: String(req.user.id),
        details: { email: req.user.email },
        ipAddress: req.ip
      });
      console.log(`[AuditLog] Password changed: ${req.user.email}`);
    } catch (err) {
      console.error("[AuditLog] Error creating password_changed log:", err.message);
    }
  }

  res.json({
    success: true,
    message: "Đổi mật khẩu thành công"
  });
});

// Logout - ghi log đăng xuất ( được gọi từ frontend khi logout )
const logout = asyncHandler(async (req, res) => {
  // Audit log - logout
  if (AuditLog && req.user) {
    try {
      await AuditLog.create({
        userId: req.user.id,
        action: "logout",
        resourceType: "user",
        resourceId: String(req.user.id),
        details: { email: req.user.email },
        ipAddress: req.ip
      });
      console.log(`[AuditLog] User logout: ${req.user.email}`);
    } catch (err) {
      console.error("[AuditLog] Error creating logout log:", err.message);
    }
  }

  res.json({
    success: true,
    message: "Đăng xuất thành công"
  });
});

module.exports = {
  login,
  register,
  getProfile,
  updateProfile,
  changePassword,
  logout
};
