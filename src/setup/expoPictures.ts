// The phone side of the picture tools in files.ts: expo-image-manipulator
// reads a picture's size and makes a smaller copy in the cache folder.
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import type { Pictures } from "./files";

export const expoPictures: Pictures = {
  async size(uri) {
    const image = await ImageManipulator.manipulate(uri).renderAsync();
    try {
      return { width: image.width, height: image.height };
    } finally {
      image.release();
    }
  },
  async shrink(uri, to, png) {
    const image = await ImageManipulator.manipulate(uri)
      .resize(to)
      .renderAsync();
    try {
      const saved = await image.saveAsync(
        png
          ? { format: SaveFormat.PNG }
          : { format: SaveFormat.JPEG, compress: 0.9 },
      );
      return saved.uri;
    } finally {
      image.release();
    }
  },
};
