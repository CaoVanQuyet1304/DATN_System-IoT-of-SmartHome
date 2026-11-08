let ioInstance;
const { User } = require("../models");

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

  ioInstance.to(["role:admin", "role:user"]).emit(eventName, payload);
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

    for (const socket of sockets) {
      for (const room of socket.rooms) {
        if (room === "role:admin" || room === "role:user") {
          await socket.leave(room);
        }
      }

      await socket.join(user.role === "admin" ? "role:admin" : "role:user");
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
