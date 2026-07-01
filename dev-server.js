require('dotenv').config();

const { createAppServer } = require('./server/server');

const port = Number(process.env.PORT || 8000);

if (require.main === module) {
    const server = createAppServer().listen(port, '127.0.0.1', () => {
        console.log(`http://127.0.0.1:${port}`);
    });

    process.on('SIGINT', () => {
        server.close(() => process.exit(0));
    });
}

module.exports = { createAppServer };
