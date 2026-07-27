// Central place for every environment variable the server reads.
// Nothing here is required for local development - the app falls back to a
// JSON file and local disk uploads when the cloud services aren't configured.

const rawMongoUri = (process.env.MONGODB_URI || '').trim();
const rawCloudinaryUrl = (process.env.CLOUDINARY_URL || '').trim();

function banner(lines) {
  console.error('\n' + '='.repeat(70));
  for (const line of lines) console.error(line);
  console.error('='.repeat(70) + '\n');
}

// A malformed CLOUDINARY_URL makes the cloudinary library throw the moment it
// is imported, which would take the whole site down over a photo-storage typo.
// Check the format ourselves and carry on without it instead.
let cloudinaryUrl = rawCloudinaryUrl;
if (rawCloudinaryUrl && !rawCloudinaryUrl.startsWith('cloudinary://')) {
  banner([
    'WARNING: CLOUDINARY_URL is not in the right format, so it is being ignored.',
    '',
    '  Expected: cloudinary://API_KEY:API_SECRET@CLOUD_NAME',
    '  Copy the whole "API environment variable" from your Cloudinary dashboard,',
    '  not just the API key or cloud name.',
    '',
    '  The site will still run, but photos are saved to this server\'s own disk',
    '  and will be LOST when it restarts. Fix the value to store them properly.',
  ]);
  cloudinaryUrl = '';
}

// The database is different: quietly falling back to a local file would reset
// every account, listing and message, so a bad value must stop the server.
let mongoUriError = '';
if (rawMongoUri) {
  if (/[<>]/.test(rawMongoUri)) {
    mongoUriError =
      'MONGODB_URI still contains a placeholder in angle brackets, e.g. <db_username>.\n' +
      '  Replace it with your real Atlas database username and password.';
  } else if (!/^mongodb(\+srv)?:\/\//.test(rawMongoUri)) {
    mongoUriError =
      'MONGODB_URI must start with "mongodb://" or "mongodb+srv://".\n' +
      '  Copy it from Atlas via Connect -> Drivers.';
  }
}

module.exports = {
  port: Number(process.env.PORT) || 4000,
  jwtSecret: process.env.JWT_SECRET || 'skymarket-dev-secret-change-in-production',

  // Storage backends: cloud when configured, local files otherwise.
  mongoUri: rawMongoUri,
  useMongo: Boolean(rawMongoUri),
  mongoUriError,
  cloudinaryUrl,
  useCloudinary: Boolean(cloudinaryUrl),

  // Restrict signups to school emails, e.g. "sun.edu.ng". Empty = allow any.
  allowedEmailDomain: process.env.ALLOWED_EMAIL_DOMAIN || '',

  // Fill an empty database with demo data on boot.
  seedOnBoot: process.env.SEED_ON_BOOT === '1',

  // How many listings one page of the feed returns.
  pageSize: Number(process.env.PAGE_SIZE) || 24,

  banner,
};
