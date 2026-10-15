const http = require("http");
const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const app = require("./app");
const env = require("./config/env");
const { sequelize, Setting, User, UserDevicePermission } = require("./models");
const { initializeMqtt } = require("./services/mqttService");
const { setSocketServer } = require("./services/socketService");
const { initializeAutomation } = require("./services/automationService");
const { startEmailQueueWorker } = require("./services/emailQueueService");
const { startRetentionPolicyWorker } = require("./services/retentionPolicyService");

async function bootstrap() {
  try {
    await sequelize.authenticate();
    // sync() để đồng bộ model với database
    await sequelize.sync();
    console.log("[Database] ✅ Kết nối và đồng bộ cơ sở dữ liệu thành công");

    // Kiểm tra admin user
    // const { User } = require("./models");
    // const adminUser = await User.findOne({ where: { email: "admin@email.com" } });
    
    // if (!adminUser) {
    //   console.log("[Database] ⚠️  Chưa có admin user");
    //   console.log("[Database] 💡 Hãy chạy: npm run seed");
    // } else {
    //   console.log("[Database] ✅ Admin user đã tồn tại");
    // }
    console.log("[Database] ⚠️  Admin user check disabled temporarily");

    const server = http.createServer(app);
    const io = new Server(server, {
      cors: { origin: "*" }
    });

    io.use(async (socket, next) => {
      try {
        const token = socket.handshake.auth?.token;
        if (!token) {
          return next(new Error("Authentication required"));
        }

        const decoded = jwt.verify(token, env.app.jwtSecret);
        const user = await User.findByPk(decoded.id);
        if (!user || !user.isActive || !["admin", "operator"].includes(user.role)) {
          return next(new Error("Authentication failed"));
        }

        const permissions = user.role === "operator"
          ? await UserDevicePermission.findAll({
              where: { userId: user.id },
              attributes: ["deviceId"]
            })
          : [];

        socket.data.userId = user.id;
        socket.data.role = user.role;
        socket.data.deviceIds = permissions.map((permission) => permission.deviceId);
        next();
      } catch (error) {
        next(new Error("Authentication failed"));
      }
    });

    setSocketServer(io);

    io.on("connection", (socket) => {
      socket.join(`user:${socket.data.userId}`);
      if (socket.data.role === "admin") {
        socket.join("role:admin");
      } else {
        for (const deviceId of socket.data.deviceIds) {
          socket.join(`device:${deviceId}`);
        }
      }
      console.log(`[Socket] Client connected: ${socket.id}`);
      socket.on("disconnect", () => {
        console.log(`[Socket] Client disconnected: ${socket.id}`);
      });
    });

    await initializeMqtt();
    await initializeAutomation();
    startEmailQueueWorker();
    startRetentionPolicyWorker();

    server.listen(env.app.port, () => {
      console.log(`[Server] ${env.app.name} đang chạy tại http://localhost:${env.app.port}`);
    });
  } catch (error) {
    console.error("[Server] Khởi động thất bại:", error.message);
    process.exit(1);
  }
}

bootstrap();
