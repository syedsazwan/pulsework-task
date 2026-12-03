import mongoose from 'mongoose';
import { env } from './env.js';

export const connectDB = async () => {
    try {
        const uri = process.env.MONGO_URL || env.mongodbUri;
        await mongoose.connect(uri);

        console.log('[pulseworks-backend] Database Connected Successfully');
    } catch (error) {
        console.error(
            '[pulseworks-backend] Database Connection Failed:',
            error.message
        );
        throw error;
    }
};

export const disconnectDB = async () => {
    await mongoose.disconnect();
};

export default connectDB;
