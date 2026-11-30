import mongoose from 'mongoose';

export async function connectDB() {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/industrial_xr_maintenance';
  try {
    const conn = await mongoose.connect(uri, { serverSelectionTimeoutMS: 2000 });
    console.log(`[MongoDB] Connected: ${conn.connection.host}/${conn.connection.name}`);
    return false;
  } catch {
    console.log('[MongoDB] Local instance unavailable — starting in-memory MongoDB server...');
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const mongod = await MongoMemoryServer.create();
    const memUri = mongod.getUri();
    const conn = await mongoose.connect(memUri);
    console.log(`[MongoDB Memory] Connected: ${conn.connection.host}`);
    return true;
  }
}