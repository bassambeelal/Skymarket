// Central place for every environment variable the server reads.
// Nothing here is required for local development - the app falls back to a
// JSON file and local disk uploads when the cloud services aren't configured.

const mongoUri = process.env.MONGODB_URI || '';
const cloudinaryUrl = process.env.CLOUDINARY_URL || '';

module.exports = {
  port: Number(process.env.PORT) || 4000,
  jwtSecret: process.env.JWT_SECRET || 'skymarket-dev-secret-change-in-production',

  // Storage backends: cloud when configured, local files otherwise.
  mongoUri,
  useMongo: Boolean(mongoUri),
  cloudinaryUrl,
  useCloudinary: Boolean(cloudinaryUrl),

  // Restrict signups to school emails, e.g. "sun.edu.ng". Empty = allow any.
  allowedEmailDomain: process.env.ALLOWED_EMAIL_DOMAIN || '',

  // Fill an empty database with demo data on boot.
  seedOnBoot: process.env.SEED_ON_BOOT === '1',

  // How many listings one page of the feed returns.
  pageSize: Number(process.env.PAGE_SIZE) || 24,
};
