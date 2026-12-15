const { Sequelize } = require("sequelize");
const defineUser = require("../models/user");

describe("user password hashing", () => {
  let sequelize;
  let User;

  beforeAll(() => {
    sequelize = new Sequelize("database", "username", "password", {
      dialect: "mysql",
      logging: false
    });
    User = defineUser(sequelize);
  });

  afterAll(async () => {
    await sequelize.close();
  });

  test("hashes a new user's password once so it can be verified", async () => {
    const user = User.build({
      email: "new@example.com",
      password: "correct-password"
    });

    await User.runHooks("beforeCreate", user);

    expect(user.password).not.toBe("correct-password");
    await expect(user.comparePassword("correct-password")).resolves.toBe(true);
  });

  test("hashes a reset password once so the temporary password can be used", async () => {
    const user = User.build({
      email: "existing@example.com",
      password: "old-password"
    });
    await User.runHooks("beforeCreate", user);

    user.password = "temporary-password";
    await User.runHooks("beforeUpdate", user);

    await expect(user.comparePassword("temporary-password")).resolves.toBe(true);
    await expect(user.comparePassword("old-password")).resolves.toBe(false);
  });
});
