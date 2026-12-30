// Gym pictures: how long one lasts and how big it can be. (The app and the server go by the same.)
export const PIC_DAYS = 14;
export const PIC_MAX = 420000; // characters, as it's sent (about 300 KB)
export const picAlive = (at, now = Date.now()) => Number(at) > 0 && now - Number(at) < PIC_DAYS * 86400000;
export const picDaysLeft = (at, now = Date.now()) => Math.max(1, Math.ceil(PIC_DAYS - (now - Number(at)) / 86400000));
