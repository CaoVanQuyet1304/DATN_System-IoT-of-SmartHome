jest.mock("../models", () => ({
  User: {
    findByPk: jest.fn(),
    findOne: jest.fn()
  },
  AuditLog: {}
}));

const { User } = require("../models");
const { getProfile, updateProfile } = require("../controllers/authController");

function createResponse() {
  const res = {
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json: jest.fn()
  };
  return res;
}

function createUser(overrides = {}) {
  const user = {
    id: 7,
    email: "user@example.com",
    fullName: "Nguyen Van A",
    phone: "0901234567",
    department: "Engineering",
    avatar: "",
    role: "user",
    isActive: true,
    lastActivity: new Date("2026-11-02T10:00:00.000Z"),
    lastLoginAt: new Date("2026-11-02T09:00:00.000Z"),
    lastLoginIp: "127.0.0.1",
    createdAt: new Date("2026-10-01T10:00:00.000Z"),
    updatedAt: new Date("2026-11-02T10:00:00.000Z"),
    update: jest.fn(async function (values) {
      Object.assign(this, values);
      return this;
    }),
    ...overrides
  };
  return user;
}

describe("account profile API", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("returns the account fields without the password", async () => {
    const user = createUser();
    User.findByPk.mockResolvedValue(user);
    const res = createResponse();

    await getProfile({ user: { id: 7 } }, res, jest.fn());

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: expect.objectContaining({
        id: 7,
        email: "user@example.com",
        fullName: "Nguyen Van A",
        phone: "0901234567",
        department: "Engineering",
        role: "user",
        isActive: true,
        lastLoginIp: "127.0.0.1"
      })
    });
    expect(res.json.mock.calls[0][0].data).not.toHaveProperty("password");
  });

  test("persists the editable profile fields and returns saved data", async () => {
    const user = createUser();
    User.findByPk.mockResolvedValue(user);
    User.findOne.mockResolvedValue(null);
    const res = createResponse();

    await updateProfile({
      user: { id: 7 },
      body: {
        fullName: "  Nguyen Thi B ",
        email: "NEW@example.com",
        phone: "+84 901 234 567",
        department: "  Operations ",
        avatar: "https://example.com/avatar.png"
      }
    }, res, jest.fn());

    expect(user.update).toHaveBeenCalledWith({
      fullName: "Nguyen Thi B",
      email: "new@example.com",
      phone: "+84 901 234 567",
      department: "Operations",
      avatar: "https://example.com/avatar.png"
    });
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      success: true,
      data: expect.objectContaining({
        fullName: "Nguyen Thi B",
        email: "new@example.com",
        department: "Operations"
      })
    }));
  });

  test.each([
    [{ fullName: "A", email: "user@example.com" }, "Họ tên phải có từ 2 đến 100 ký tự."],
    [{ fullName: "Valid Name", email: "bad-email" }, "Email không hợp lệ hoặc vượt quá 100 ký tự."],
    [{ fullName: "Valid Name", email: "user@example.com", phone: "abc" }, "Số điện thoại phải có định dạng hợp lệ và không quá 20 ký tự."],
    [{ fullName: "Valid Name", email: "user@example.com", avatar: "data:image/png;base64,abc" }, "Đường dẫn ảnh chỉ được sử dụng giao thức http:// hoặc https://."]
  ])("rejects invalid profile data with a specific message", async (body, message) => {
    User.findByPk.mockResolvedValue(createUser());
    const res = createResponse();

    await updateProfile({ user: { id: 7 }, body }, res, jest.fn());

    expect(res.statusCode).toBe(400);
    expect(res.json).toHaveBeenCalledWith({ success: false, message });
    expect(User.findOne).not.toHaveBeenCalled();
  });

  test("rejects an email already assigned to another account", async () => {
    const user = createUser();
    User.findByPk.mockResolvedValue(user);
    User.findOne.mockResolvedValue({ id: 8 });
    const res = createResponse();

    await updateProfile({
      user: { id: 7 },
      body: { fullName: "Valid Name", email: "taken@example.com" }
    }, res, jest.fn());

    expect(res.statusCode).toBe(409);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "Email này đã được sử dụng bởi tài khoản khác."
    });
    expect(user.update).not.toHaveBeenCalled();
  });
});
