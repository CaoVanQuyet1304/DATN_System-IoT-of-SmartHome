let ioInstance;
const { User, UserDevicePermission } = require("../models");
const { DEVICE_ROOM_PREFIX } = require("../middlewares/devicePermission");

function setSocketServer(io) {
  ioInstance = io;
}

function getSocketServer() {
  return ioInstance;
}

function emitEvent(eventName, payload) {
  if (!ioInstance) {
    return;
  }

  const deviceId = payload?.deviceId
    || payload?.device?.id
    || payload?.device?.deviceId
    || payload?.sensors?.[0]?.deviceId
    || (eventName === "device:status" ? payload?.id : null);

  if (!deviceId) {
    console.error(`[Socket] Cannot scope ${eventName} without a device ID`);
    return;
  }

  ioInstance.to("role:admin").to(`${DEVICE_ROOM_PREFIX}${deviceId}`).emit(eventName, payload);
}

async function refreshUserAccess(userId) {
  if (!ioInstance) {
    return;
  }

  const userRoom = `user:${userId}`;
  try {
    const user = await User.findByPk(userId, { attributes: ["id", "role", "isActive"] });
    if (!user || !user.isActive || !["admin", "user"].includes(user.role)) {
      ioInstance.in(userRoom).disconnectSockets(true);
      return;
    }

    const sockets = await ioInstance.in(userRoom).fetchSockets();
    const permissions = user.role === "admin"
      ? []
      : await UserDevicePermission.findAll({
        where: { userId },
        attributes: ["deviceId"]
      });

    for (const socket of sockets) {
      for (const room of socket.rooms) {
        if (room === "role:admin" || room === "role:user" || room.startsWith(DEVICE_ROOM_PREFIX)) {
          await socket.leave(room);
        }
      }

      if (user.role === "admin") {
        await socket.join("role:admin");
      } else {
        for (const { deviceId } of permissions) {
          await socket.join(`${DEVICE_ROOM_PREFIX}${deviceId}`);
        }
      }
    }
  } catch (error) {
    ioInstance.in(userRoom).disconnectSockets(true);
    throw error;
  }
}

module.exports = {
  setSocketServer,
  getSocketServer,
  emitEvent,
  refreshUserAccess
};
