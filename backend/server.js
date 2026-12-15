const http = require("http");
const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const app = require("./app");
const env = require("./config/env");
const { sequelize, Setting, User, UserDevicePermission } = require("./models");
const { backfillControlMethods } = require("./services/controlMethodService");
const { initializeMqtt } = require("./services/mqttService");
const { setSocketServer } = require("./services/socketService");
const { initializeAutomation } = require("./services/automationService");
const { startEmailQueueWorker } = require("./services/emailQueueService");
const { startRetentionPolicyWorker } = require("./services/retentionPolicyService");
const { applySystemSettings } = require("./services/systemSettingsService");
const { DEVICE_ROOM_PREFIX } = require("./middlewares/devicePermission");

async function bootstrap() {
  try {
    await sequelize.authenticate();
    // sync() để đồng bộ model với database
    await sequelize.sync();
    const backfilledControlMethods = await backfillControlMethods();
    if (backfilledControlMethods) {
      console.log(`[Database] Backfilled ${backfilledControlMethods} control method(s)`);
    }
    console.log("[Database] ✅ Kết nối và đồng bộ cơ sở dữ liệu thành công");
    await applySystemSettings();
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
        if (!user || !user.isActive || !["admin", "user"].includes(user.role)) {
          return next(new Error("Authentication failed"));
        }

        socket.data.userId = user.id;
        socket.data.role = user.role;
        next();
      } catch (error) {
        next(new Error("Authentication failed"));
      }
    });

    setSocketServer(io);

    io.on("connection", async (socket) => {
      try {
        socket.join(`user:${socket.data.userId}`);
        if (socket.data.role === "admin") {
          socket.join("role:admin");
        } else {
          const permissions = await UserDevicePermission.findAll({
            where: { userId: socket.data.userId },
            attributes: ["deviceId"]
          });
          for (const { deviceId } of permissions) {
            socket.join(`${DEVICE_ROOM_PREFIX}${deviceId}`);
          }
        }
      } catch (error) {
        console.error("[Socket] Failed to load device permissions:", error.message);
        socket.disconnect(true);
        return;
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
