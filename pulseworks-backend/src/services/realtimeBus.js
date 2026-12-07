/**
 * Shared real-time event bus bridging Express REST controllers and Socket.io.
 */
export function createRealtimeBus() {
  let ioInstance = null;

  return {
    setIo(io) {
      ioInstance = io;
    },

    getIo() {
      return ioInstance;
    },

    emitToWorkspace(event, payload) {
      if (!ioInstance) return;
      ioInstance.to("workspace:main").emit(event, payload);
    },

    emitToUser(userId, event, payload) {
      if (!ioInstance || !userId) return;
      ioInstance.to(`user:${String(userId)}`).emit(event, payload);
    },
  };
}
