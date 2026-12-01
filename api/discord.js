export default async function handler(req, res) {
    const { id } = req.query;
    if (!id || !/^\d{17,20}$/.test(id)) {
        return res.status(400).json({ error: 'Neplatné Discord ID' });
    }

    const token = process.env.DISCORD_BOT_TOKEN;
    const guildId = process.env.DISCORD_GUILD_ID;
    const wlRoleId = process.env.DISCORD_WL_ROLE_ID;

    if (!token) {
        return res.status(500).json({ error: 'Chybí DISCORD_BOT_TOKEN ve Vercelu' });
    }

    try {
        const response = await fetch(`https://discord.com/api/v10/users/${id}`, {
            headers: { Authorization: `Bot ${token}` },
            cache: 'no-store'
        });

        if (!response.ok) {
            return res.status(response.status).json({ error: 'Uživatel nenalezen' });
        }

        const user = await response.json();
        const ext = user.avatar && user.avatar.startsWith('a_') ? 'gif' : 'png';
        const avatarUrl = user.avatar
            ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${ext}?size=256`
            : 'https://cdn.discordapp.com/embed/avatars/0.png';

        let hasWhitelist = false;
        if (guildId && wlRoleId) {
            try {
                const memberRes = await fetch(`https://discord.com/api/v10/guilds/${guildId}/members/${id}`, {
                    headers: { Authorization: `Bot ${token}` },
                    cache: 'no-store'
                });
                if (memberRes.ok) {
                    const member = await memberRes.json();
                    hasWhitelist = Array.isArray(member.roles) && member.roles.includes(wlRoleId);
                }
            } catch (e) {}
        }

        // Žádná mezipaměť – změna role na Discordu se projeví ihned
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
        return res.status(200).json({
            id: user.id,
            username: user.username,
            global_name: user.global_name || user.username,
            avatarUrl,
            hasWhitelist
        });
    } catch (err) {
        return res.status(500).json({ error: 'Chyba při komunikaci s Discordem' });
    }
}
