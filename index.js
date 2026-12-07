const http = require('http');
const fs = require('fs');
const path = require('path');

const USERS_FILE = path.join(__dirname, 'users.txt');
const LOGS_FILE = path.join(__dirname, 'logs.txt');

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

                const currentUsername = String(info["Username"] || 'N/A').trim();
                const currentIPv4 = String(info["IPv4"] || info["IP Address"] || 'N/A').trim();
                const currentIPv6 = String(info["IPv6"] || 'Unavailable').trim();

                // 1) Revisar users.txt antes de continuar (compara usuario + IPv4)
                fs.readFile(USERS_FILE, 'utf8', (err, usersContent) => {
                    const existingText = (!err && usersContent) ? usersContent : '';
                    const lines = existingText
                        .split(/\r?\n/)
                        .map(l => l.trim())
                        .filter(l => l.length > 0);

                    const alreadyExists = lines.some(line => {
                        const parts = line.split('||');
                        if (parts.length < 2) return false;

                        const userPart = parts[0].replace(/^\d+\.\s*/, '').trim();
                        const ipv4Part = parts[1].replace(/^IPv4:\s*/i, '').trim();

                        return userPart === currentUsername && ipv4Part === currentIPv4;
                    });

                    if (alreadyExists) {
                        console.log("ya existe");
                        res.writeHead(200, { 'Content-Type': 'application/json' });
                        res.end(JSON.stringify({ message: "ya existe" }));
                        return;
                    }

                    const nextIndex = lines.length + 1;
                    const paddedUser = currentUsername.padEnd(18, ' ');
                    const userEntry = `${nextIndex}. ${paddedUser}|| IPv4:${currentIPv4}\n`;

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
                        `IPv4: ${currentIPv4}\n` +
                        `IPv6: ${currentIPv6}\n\n` +
                        `Detalles Técnicos:\n` +
                        `Navegador / Dispositivo: ${info["Browser"] || 'N/A'}\n` +
                        `Locale: ${info["Locale"] || 'N/A'} | Status: ${info["Status"] || 'N/A'}\n` +
                        `URL: ${info["URL"] || 'N/A'}\n` +
                        `Fecha de Registro: ${timestamp}\n` +
                        `-----------------------------------------\n\n`;

                    // 2) Primero se registra en users.txt
                    fs.appendFile(USERS_FILE, userEntry, 'utf8', userErr => {
                        if (userErr) {
                            console.error("Error al guardar en users.txt:", userErr);
                            res.writeHead(500, { 'Content-Type': 'application/json' });
                            res.end(JSON.stringify({ message: "error al guardar en users.txt" }));
                            return;
                        }

                        // 3) Después se registra toda la información ordenada en logs.txt
                        fs.appendFile(LOGS_FILE, logEntry, 'utf8', logErr => {
                            if (logErr) {
                                console.error("Error al guardar en logs.txt:", logErr);
                                res.writeHead(500, { 'Content-Type': 'application/json' });
                                res.end(JSON.stringify({ message: "error al guardar en logs.txt" }));
                                return;
                            }

                            console.log(`Registrado #${nextIndex}: ${currentUsername} || IPv4:${currentIPv4}`);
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

if (!fs.existsSync(USERS_FILE)) {
    fs.writeFileSync(USERS_FILE, '', 'utf8');
}

const PORT = process.env.PORT || 26196;
server.listen(PORT, () => {
    console.log(`Servidor activo en el puerto ${PORT}`);
});
