require('dotenv').config()

const PORT = process.env.PORT
const nodeEnv = process.env.NODE_ENV
const MONGODB_URI = nodeEnv === 'test'?process.env.MONGO_TEST:process.env.MONGODB_URI

module.exports = { MONGODB_URI, PORT }