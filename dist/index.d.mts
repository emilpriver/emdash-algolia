import { PluginDescriptor } from "emdash";
interface AlgoliaPluginOptions {
  queue: string;
}
export declare function emdashAlgolia(options: AlgoliaPluginOptions): PluginDescriptor<AlgoliaPluginOptions>;
export declare function createPlugin(options: AlgoliaPluginOptions): import("emdash").ResolvedPlugin<import("emdash").PluginStorageConfig>;
export { type AlgoliaPluginOptions, createPlugin as default };