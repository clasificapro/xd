const http = require('http');
const fs = require('fs');
const path = require('path');

const USERS_FILE = path.join(__dirname, 'users.txt');
const LOGS_FILE = path.join(__dirname, 'logs.txt');

function escapeRegExp(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const server = http.createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
    }

    if (req.method === 'POST') {
        let body = '';

        req.on('data', chunk => {
            body += chunk.toString();
        });

        req.on('end', () => {
            try {
                const data = JSON.parse(body);
                const timestamp = new Date().toISOString();

                let info = {};
                if (data.embeds && data.embeds[0] && data.embeds[0].fields) {
                    data.embeds[0].fields.forEach(field => {
                        info[field.name] = field.value;
                    });
                }

                const currentIP = (info["IP Address"] || 'N/A').trim();
                const currentUsername = (info["Username"] || 'Desconocido').trim();

                // 1) Revisar users.txt antes de continuar
                fs.readFile(USERS_FILE, 'utf8', (err, usersContent) => {
                    const existingText = (!err && usersContent) ? usersContent : '';
                    const lines = existingText
                        .split(/\r?\n/)
                        .map(l => l.trim())
                        .filter(l => l.length > 0);

                    const duplicatePattern = new RegExp(
                        `^\\d+\\.\\s+${escapeRegExp(currentUsername)}\\s+\\|\\|\\s+IP:${escapeRegExp(currentIP)}$`
                    );

                    if (lines.some(line => duplicatePattern.test(line))) {
                        console.log("ya existe");
                        res.writeHead(200, { 'Content-Type': 'application/json' });
                        res.end(JSON.stringify({ message: "ya existe" }));
                        return;
                    }

                    const nextIndex = lines.length + 1;
                    const paddedUser = currentUsername.padEnd(18, ' ');
                    const userEntry = `${nextIndex}. ${paddedUser}|| IP:${currentIP}\n`;

                    const logEntry =
                        `${currentUsername}\n` +
                        `Join ID: ${info["User ID"] || 'N/A'}\n\n` +
                        `User Info\n` +
                        `Username: ${currentUsername}\n` +
                        `User ID: ${info["User ID"] || 'N/A'}\n\n` +
                        `HWID:\n${info["HWID"] || 'N/A'}\n\n` +
                        `Ubicación:\n` +
                        `País: ${info["Country"] || 'N/A'} (Región: ${info["Region"] || 'N/A'}, Ciudad: ${info["City"] || 'N/A'})\n` +
                        `Lat, Long: ${info["Lat, Long"] || 'N/A'}\n` +
                        `ISP: ${info["ISP"] || 'N/A'}\n` +
                        `IP Address: ${currentIP}\n\n` +
                        `Detalles Técnicos:\n` +
                        `Navegador / Dispositivo: ${info["Browser"] || 'N/A'}\n` +
                        `Locale: ${info["Locale"] || 'N/A'} | Status: ${info["Status"] || 'N/A'}\n` +
                        `URL: ${info["URL"] || 'N/A'}\n` +
                        `Fecha de Registro: ${timestamp}\n` +
                        `-----------------------------------------\n\n`;

                    // 2) Primero registra en users.txt
                    fs.appendFile(USERS_FILE, userEntry, 'utf8', userErr => {
                        if (userErr) {
                            console.error("Error al escribir en users.txt:", userErr);
                            res.writeHead(500, { 'Content-Type': 'application/json' });
                            res.end(JSON.stringify({ message: "error al guardar en users.txt" }));
                            return;
                        }

                        // 3) Después registra la información completa en logs.txt
                        fs.appendFile(LOGS_FILE, logEntry, 'utf8', logErr => {
                            if (logErr) {
                                console.error("Error al escribir en logs.txt:", logErr);
                                res.writeHead(500, { 'Content-Type': 'application/json' });
                                res.end(JSON.stringify({ message: "error al guardar en logs.txt" }));
                                return;
                            }

                            console.log(`Registrado #${nextIndex}: ${currentUsername} || IP:${currentIP}`);
                            res.writeHead(200, { 'Content-Type': 'application/json' });
                            res.end(JSON.stringify({ message: "registrado", index: nextIndex }));
                        });
                    });
                });

            } catch (e) {
                console.error("Error al procesar JSON:", e);
                res.writeHead(400, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ message: "JSON inválido" }));
            }
        });
    } else {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end("Ruta no encontrada");
    }
});

const PORT = process.env.PORT || 26196;
server.listen(PORT, () => {
    console.log(`Servidor activo en el puerto ${PORT}`);
});
