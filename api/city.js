// Vercel guesses the visitor's city from the connection. We return only the name. Nothing is logged or stored here.
module.exports = (req, res) => {
  let city = ''; try { city = decodeURIComponent(req.headers['x-vercel-ip-city'] || ''); } catch { /* leave it empty */ }
  const country = req.headers['x-vercel-ip-country'] || '';
  res.setHeader('Cache-Control', 'private, no-store');
  res.status(200).json({ city: (city && country && country !== 'IN' ? city + ', ' + country : city).slice(0, 60) });
};
