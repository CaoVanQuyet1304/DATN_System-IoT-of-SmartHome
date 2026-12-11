jest.mock("../models", () => ({
  User: { findByPk: jest.fn() }
}));

const jwt = require("jsonwebtoken");
const env = require("../config/env");
const { User } = require("../models");
const auth = require("../middlewares/auth");

describe("authentication middleware", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("rejects a disabled user before device permission checks", async () => {
    User.findByPk.mockResolvedValue({ id: 8, role: "user", isActive: false });
    const req = {
      headers: {
        authorization: `Bearer ${jwt.sign({ id: 8 }, env.app.jwtSecret)}`
      }
    };
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
    const next = jest.fn();

    await auth()(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "Tài khoản đã bị vô hiệu hóa"
    });
    expect(next).not.toHaveBeenCalled();
  });
});
