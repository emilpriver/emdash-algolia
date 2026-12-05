export declare function SyncPage(): import("react/jsx-runtime").JSX.Element;
export declare function AnalyticsPage(): import("react/jsx-runtime").JSX.Element;
export declare function AlgoliaPresencePanel({ collection, entry }: {
  collection: string;
  entry: {
    id: string;
    status?: string;
    updatedAt?: string;
  };
}): import("react/jsx-runtime").JSX.Element;
declare function OpenConfiguration(): null;
export declare const pages: {
  "/": typeof OpenConfiguration;
  "/sync": typeof SyncPage;
  "/analytics": typeof AnalyticsPage;
};
export declare const contentEditorPanels: {
  id: string;
  title: string;
  component: typeof AlgoliaPresencePanel;
}[];
export {};