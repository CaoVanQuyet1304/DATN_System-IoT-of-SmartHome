let ioInstance;
const { User, UserDevicePermission } = require("../models");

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
    || payload?.id
    || payload?.sensors?.[0]?.deviceId;

  if (!deviceId) {
    console.error(`[Socket] Cannot scope ${eventName} without a device ID`);
    return;
  }

  ioInstance.to(["role:admin", `device:${deviceId}`]).emit(eventName, payload);
}

async function refreshUserAccess(userId) {
  if (!ioInstance) {
    return;
  }

  const userRoom = `user:${userId}`;
  try {
    const user = await User.findByPk(userId, { attributes: ["id", "role", "isActive"] });
    if (!user || !user.isActive || !["admin", "operator"].includes(user.role)) {
      ioInstance.in(userRoom).disconnectSockets(true);
      return;
    }

    const permissions = user.role === "operator"
      ? await UserDevicePermission.findAll({
          where: { userId },
          attributes: ["deviceId"]
        })
      : [];
    const sockets = await ioInstance.in(userRoom).fetchSockets();

    for (const socket of sockets) {
      for (const room of socket.rooms) {
        if (room.startsWith("device:") || room === "role:admin") {
          await socket.leave(room);
        }
      }

      if (user.role === "admin") {
        await socket.join("role:admin");
      } else {
        for (const permission of permissions) {
          await socket.join(`device:${permission.deviceId}`);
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
