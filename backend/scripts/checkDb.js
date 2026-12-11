/**
 * Database connectivity check: node scripts/checkDb.js
 * Prints the target, the MongoDB version and collection counts. Never prints
 * credentials.
 */
const mongoose = require('mongoose');
require('dotenv').config();

const {
    assertConfig,
    describeMongoTarget,
    mongoErrorHint
} = require('../config/env');

async function main() {
    const config = assertConfig();

    console.log(`Target: ${describeMongoTarget(config.mongodbUri)}`);

    await mongoose.connect(config.mongodbUri, {
        serverSelectionTimeoutMS: 10000
    });

    const admin = mongoose.connection.db.admin();
    const info = await admin.serverStatus().catch(() => null);

    console.log(`Database: ${mongoose.connection.name}`);
    console.log(`Server version: ${info ? info.version : 'not available'}`);

    const collections = await mongoose.connection.db.listCollections().toArray();

    if (collections.length === 0) {
        console.log('Collections: (none)');
    } else {
        for (const collection of collections) {
            const count = await mongoose.connection.db
                .collection(collection.name)
                .countDocuments();
            console.log(`Collection ${collection.name}: ${count} documents`);
        }
    }

    console.log('Connection OK.');
}

main()
    .catch((error) => {
        console.error(`Connection FAILED: ${error.message}`);
        if (process.env.MONGODB_URI) {
            console.error(
                `Target: ${describeMongoTarget(process.env.MONGODB_URI)}`
            );
            console.error(`Hint: ${mongoErrorHint(error)}`);
        }
        process.exitCode = 1;
    })
    .finally(async () => {
        await mongoose.disconnect().catch(() => {});
    });
