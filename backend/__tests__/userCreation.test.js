jest.mock("../models", () => ({
  User: {
    findOne: jest.fn(),
    findByPk: jest.fn(),
    create: jest.fn()
  },
  AuditLog: {
    create: jest.fn()
  }
}));

jest.mock("../services/socketService", () => ({
  refreshUserAccess: jest.fn()
}));

const { User, AuditLog } = require("../models");
const { createUser, resetUserPassword } = require("../controllers/userController");

describe("create user API", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("passes the plaintext password to the model hashing hook", async () => {
    const newUser = {
      id: 12,
      email: "new@example.com",
      fullName: "New User",
      role: "user"
    };
    User.findOne.mockResolvedValue(null);
    User.create.mockResolvedValue(newUser);
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };

    await createUser({
      body: {
        email: newUser.email,
        password: "correct-password",
        fullName: newUser.fullName
      }
    }, res, jest.fn());

    expect(User.create).toHaveBeenCalledWith(expect.objectContaining({
      email: newUser.email,
      password: "correct-password",
      fullName: newUser.fullName
    }));
    expect(res.status).toHaveBeenCalledWith(201);
  });

  test("returns a generated temporary password and never stores it in the audit log", async () => {
    const user = {
      id: 20,
      email: "forgot@example.com",
      update: jest.fn()
    };
    User.findByPk.mockResolvedValue(user);
    const res = {
      json: jest.fn()
    };

    await resetUserPassword({
      params: { id: "20" },
      user: { id: 3 },
      ip: "127.0.0.1"
    }, res, jest.fn());

    const temporaryPassword = res.json.mock.calls[0][0].data.temporaryPassword;
    expect(temporaryPassword).toMatch(/^[a-f0-9]{36}$/);
    expect(user.update).toHaveBeenCalledWith({ password: temporaryPassword });
    expect(AuditLog.create).toHaveBeenCalledWith(expect.objectContaining({
      action: "user_password_reset",
      resourceId: "20",
      details: { targetUserId: 20, email: user.email }
    }));
    expect(AuditLog.create.mock.calls[0][0]).not.toHaveProperty("password");
    expect(AuditLog.create.mock.calls[0][0].details).not.toHaveProperty("temporaryPassword");
  });
});
