SELECT p.id, p.name, p.address, p.phone,
       ST_Y(p.geom::geometry) AS latitude, ST_X(p.geom::geometry) AS longitude,
       p.geom <-> here.pt AS distance_m,
       p.has_active_24h_duty, p.last_status, p.last_confirmed_at,
       count(*) OVER () AS total
FROM v_open_now AS p
CROSS JOIN (SELECT ST_SetSRID(ST_MakePoint(%(lon)s, %(lat)s), 4326)::geography AS pt) AS here
WHERE ST_DWithin(p.geom, here.pt, %(radius_m)s, false)
  AND (%(filter)s = 'open' OR p.has_active_24h_duty)
ORDER BY distance_m, p.id
LIMIT %(limit)s
