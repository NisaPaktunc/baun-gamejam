/** İstemci ve sunucunun ortak kullandığı parçalı yükleme sabitleri. */
/** Vercel tek istekte ~4,5 MB kabul eder; form bu sınırın altında kalırsa dosyalar formla birlikte gider. */
export const DIRECT_BYTES = 4 * 1024 * 1024;
export const CHUNK_BYTES = 3 * 1024 * 1024;
/** Parçalı yüklenen dosyanın form alanındaki karşılığı: `upload:<kimlik>`. */
export const UPLOAD_REF = "upload:";
