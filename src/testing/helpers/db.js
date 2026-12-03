const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
 
let server;
 
async function startTestDatabase()
{
    server = await MongoMemoryServer.create();
    await mongoose.connect(server.getUri());
 
    // Build the unique indexes (title per owner, question per deck) before any test runs
    await Promise.all(Object.values(mongoose.models).map(model => model.init()));
}
 
async function clearTestDatabase()
{
    await Promise.all(Object.values(mongoose.models).map(model => model.deleteMany({})));
}
 
async function stopTestDatabase()
{
    await mongoose.disconnect();
    await server.stop();
}
 
module.exports = { startTestDatabase, clearTestDatabase, stopTestDatabase };