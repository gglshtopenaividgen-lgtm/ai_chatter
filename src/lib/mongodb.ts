// src/lib/mongodb.ts
// DATA INTO FILE: MONGODB_URI from Vercel Environment Variables.
// DATA OUT OF FILE: A cached, high-performance MongoDB client Promise.
// AI CONTEXT: Bulletproofed for Vercel Serverless environments. Prevents 5-second connection timeouts and pool exhaustion.

import { MongoClient } from 'mongodb';

if (!process.env.MONGODB_URI) {
  throw new Error('Invalid/Missing environment variable: "MONGODB_URI"');
}

const uri = process.env.MONGODB_URI;

// Optimized options for Vercel Serverless
const options = {
    maxIdleTimeMS: 10000,
    serverSelectionTimeoutMS: 5000, // Forces quick failure instead of hanging
    connectTimeoutMS: 10000,
};

let client: MongoClient;
let clientPromise: Promise<MongoClient>;

if (process.env.NODE_ENV === 'development') {
  let globalWithMongo = global as typeof globalThis & { _mongoClientPromise?: Promise<MongoClient> };
  if (!globalWithMongo._mongoClientPromise) {
    client = new MongoClient(uri, options);
    globalWithMongo._mongoClientPromise = client.connect();
  }
  clientPromise = globalWithMongo._mongoClientPromise;
} else {
  // In production (Vercel), it's best to not use global variables
  client = new MongoClient(uri, options);
  clientPromise = client.connect();
}

export default async function getMongoClient() {
  return clientPromise;
}
