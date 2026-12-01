export default async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Použij POST' });
    }

    const { userId } = req.body || {};
    if (!userId || !/^\d{17,20}$/.test(userId)) {
        return res.status(400).json({ error: 'Neplatné Discord ID hráče' });
    }

    const token = process.env.DISCORD_BOT_TOKEN;
    const guildId = process.env.DISCORD_GUILD_ID;
    const roleId = process.env.DISCORD_WL_ROLE_ID;

    if (!token || !guildId || !roleId) {
        return res.status(500).json({ error: 'Ve Vercelu chybí DISCORD_BOT_TOKEN, DISCORD_GUILD_ID nebo DISCORD_WL_ROLE_ID' });
    }

    try {
        const response = await fetch(
            `https://discord.com/api/v10/guilds/${guildId}/members/${userId}/roles/${roleId}`,
            {
                method: 'PUT',
                headers: {
                    Authorization: `Bot ${token}`,
                    'Content-Type': 'application/json'
                }
            }
        );

        if (response.status === 204 || response.ok) {
            return res.status(200).json({ success: true });
        }

        const errData = await response.json().catch(() => ({}));
        return res.status(response.status).json({
            error: errData.message || 'Nepodařilo se nahodit roli (je hráč na Discordu a je role bota výš?)'
        });
    } catch (err) {
        return res.status(500).json({ error: 'Chyba při komunikaci s Discordem' });
    }
}
