export const maxPhotos=10
export const maxEncodedPhoto=1_400_000
// Reserve room for the recipe text, share message and JSON envelope.
export const maxImportBytes=maxPhotos*maxEncodedPhoto+200_000
