/** A text file that ships beside the bundle, as metro.config.js asks: the number names the asset. */
declare module "*.txt" {
  const asset: number;
  export default asset;
}
