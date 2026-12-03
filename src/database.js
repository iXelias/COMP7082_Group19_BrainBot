require('dotenv').config();
const mongoose = require('mongoose');

mongoose.set('bufferTimeoutMS', 2500);

async function connectDatabase()
{
    const uri = process.env.MONGODB_URI;

    if (!uri)
        throw new Error('MONGODB_URI is missing. Check your .env file.');

    for (let attempt = 1; attempt <= 3; attempt++)
    {
        try
        {
            await mongoose.connect(uri, { serverSelectionTimeoutMS: 2500 });
            console.log('Connected to MongoDB');
            return;
        }
        catch (error)
        {
            console.error(`Could not connect to MongoDB (attempt ${ attempt } of 3):`, error.message);
            if (attempt === 3)
                throw error;
        }
    }
}

module.exports = connectDatabase;