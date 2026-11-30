export const ROLE_HOME = {
  superadmin: '/admin',
  owner: '/owner',
  warden: '/warden',
  student: '/student',
  maintenance: '/maintenance',
  security: '/security',
};

// Owners land on the dashboard; the property list lives one level down for them.
// The platform operator can do everything an owner can, across every property.
export const isOwnerLike = (user) => user?.role === 'owner' || user?.role === 'superadmin';

export const propertiesPath = (role) => (role === 'owner' || role === 'superadmin' ? `${ROLE_HOME[role]}/properties` : ROLE_HOME[role]);

// Where a signed-in person belongs: a temporary password has to be replaced before anything else.
export const homeFor = (user) => (user.mustChangePassword ? '/change-password' : ROLE_HOME[user.role]);
