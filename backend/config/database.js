const { Sequelize } = require("sequelize");
const env = require("./env");

const sequelize = new Sequelize(env.db.name, env.db.user, env.db.password, {
  host: env.db.host,
  port: env.db.port,
  dialect: "mysql",
  logging: false,
  timezone: "+07:00",
  // Connection pool: tăng khả năng chịu tải khi nhiều thiết bị/API đồng thời
  pool: {
    max: env.db.poolMax,
    min: env.db.poolMin,
    acquire: env.db.poolAcquireMs,
    idle: env.db.poolIdleMs
  }
});

module.exports = sequelize;
