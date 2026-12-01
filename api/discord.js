export default async function handler(req, res) {
    const { id } = req.query;
    if (!id || !/^\d{17,20}$/.test(id)) {
        return res.status(400).json({ error: 'Neplatné Discord ID' });
    }

    const token = process.env.DISCORD_BOT_TOKEN;
    if (!token) {
        return res.status(500).json({ error: 'Chybí DISCORD_BOT_TOKEN ve Vercelu' });
    }

    try {
        const response = await fetch(`https://discord.com/api/v10/users/${id}`, {
            headers: { Authorization: `Bot ${token}` }
        });

        if (!response.ok) {
            return res.status(response.status).json({ error: 'Uživatel nenalezen' });
        }

        const user = await response.json();
        const ext = user.avatar && user.avatar.startsWith('a_') ? 'gif' : 'png';
        const avatarUrl = user.avatar
            ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${ext}?size=256`
            : 'https://cdn.discordapp.com/embed/avatars/0.png';

        res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate');
        return res.status(200).json({
            id: user.id,
            username: user.username,
            global_name: user.global_name || user.username,
            avatarUrl
        });
    } catch (err) {
        return res.status(500).json({ error: 'Chyba při komunikaci s Discordem' });
    }
}
