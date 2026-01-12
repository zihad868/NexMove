import redis from "../redis"

async function main() {
  try {
    const key = "drivers:live"

    // List members in the Geo set (it's a sorted set under the hood)
    const members = await redis.zrange(key, 0, -1)

    if (!members || members.length === 0) {
      console.log(JSON.stringify({ key, count: 0, members: [] }, null, 2))
      return
    }

    // Fetch geo positions for all members
    const positions = await redis.geopos(key, ...members)

    // Fetch per-driver metadata from hashes
    const results = [] as Array<{
      member: string
      latitude: number | null
      longitude: number | null
      meta: Record<string, string>
    }>

    for (let i = 0; i < members.length; i++) {
      const member = members[i]
      const pos = positions[i]
      const latitude = pos ? Number(pos[1]) : null
      const longitude = pos ? Number(pos[0]) : null
      const meta = await redis.hgetall(member)

      results.push({ member, latitude, longitude, meta })
    }

    console.log(
      JSON.stringify(
        {
          key,
          count: results.length,
          members: results,
        },
        null,
        2
      )
    )
  } catch (err) {
    console.error("Failed to inspect Redis geodata:", err)
  } finally {
    redis.disconnect()
  }
}

main()
