export default async function handler(req, res) {
    const token = process.env.DISCORD_BOT_TOKEN;
    const guildId = process.env.DISCORD_GUILD_ID;

    if (!token || !guildId) {
        return res.status(500).json({ error: 'Chybí DISCORD_BOT_TOKEN nebo DISCORD_GUILD_ID ve Vercelu.' });
    }

    // SEŘAZENO OD NEJVYŠŠÍ ROLE PO NEJNIŽŠÍ
    // Doplň si jen svoje Discord Role ID (pravým na roli -> Kopírovat ID role)
    const ROLE_CONFIG = [
        { roleId: '1247210029283672071',      category: 'Management',  roleName: 'Owner',        color: '#f1c40f' },
           { roleId: '1467868452575383645',      category: 'Management',  roleName: 'Co-Owner',        color: '#f1c40f' },
        { roleId: '1247210029296123957', category: 'Management',  roleName: 'Project Manager',   color: '#0019ff' },
        { roleId: '1247210029283672065',      category: 'Staff Team',  roleName: 'Head Of Staff',        color: '#f59e0b' },
        { roleId: '1410361213795434639', category: 'Staff Team',  roleName: 'Supervisior Staff',   color: '#ef4444' },
        { roleId: '1247210029283672064',      category: 'Staff Team',  roleName: 'Senior Staff',        color: '#a855f7' },
        { roleId: '1247210029271224332',        category: 'Staff Team',  roleName: 'Staff',    color: '#3b82f6' },
        { roleId: '1247210029271224330',      category: 'Staff Team',  roleName: 'Trial Staff',  color: '#10b981' }
    ];

    try {
       let members = [];
        let after = '0';

        while (true) {
            const response = await fetch(`https://discord.com/api/v10/guilds/${guildId}/members?limit=1000&after=${after}`, {
                headers: { Authorization: `Bot ${token}` }
            });

            if (!response.ok) {
                const errText = await response.text();
                return res.status(response.status).json({ error: 'Discord API chyba (zkontroluj Server Members Intent)', details: errText });
            }

            const batch = await response.json();
            if (!Array.isArray(batch) || batch.length === 0) break;

            members = members.concat(batch);
            if (batch.length < 1000) break;

            after = batch[batch.length - 1].user.id;
        }
        const categoriesMap = {};

        for (const cfg of ROLE_CONFIG) {
            if (!categoriesMap[cfg.category]) categoriesMap[cfg.category] = [];
        }

        for (const m of members) {
            if (!m.user || m.user.bot || !Array.isArray(m.roles)) continue;

            // Najde nejvyšší roli, kterou uživatel má (podle pořadí v ROLE_CONFIG)
            const matched = ROLE_CONFIG.find(cfg => m.roles.includes(cfg.roleId));
            if (!matched) continue;

            const avatarUrl = m.user.avatar
                ? `https://cdn.discordapp.com/avatars/${m.user.id}/${m.user.avatar}.png?size=128`
                : 'https://cdn.discordapp.com/embed/avatars/0.png';

            categoriesMap[matched.category].push({
                id: m.user.id,
                name: m.nick || m.user.global_name || m.user.username,
                discord: `@${m.user.username}`,
                role: matched.roleName,
                color: matched.color,
                avatar: avatarUrl,
                priority: ROLE_CONFIG.indexOf(matched)
            });
        }

        const categories = Object.entries(categoriesMap).map(([title, list]) => ({
            title,
            members: list.sort((a, b) => a.priority - b.priority || a.name.localeCompare(b.name))
        }));

        // Cache 60 sekund, aby Discord neblokoval moc požadavků
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
        return res.status(200).json({ categories });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
}
