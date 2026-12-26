import React from 'react';

export interface CraftOption {
  label: string;
  value: string | number | boolean;
}

export interface CraftBaseField {
  label?: string;
}

export interface CraftTextField extends CraftBaseField {
  type: 'text';
  placeholder?: string;
}

export interface CraftTextareaField extends CraftBaseField {
  type: 'textarea';
  placeholder?: string;
}

export interface CraftNumberField extends CraftBaseField {
  type: 'number';
  min?: number;
  max?: number;
  step?: number;
}

export interface CraftSelectField extends CraftBaseField {
  type: 'select';
  options: CraftOption[];
}

export interface CraftRadioField extends CraftBaseField {
  type: 'radio';
  options: CraftOption[];
}

export interface CraftSlotField extends CraftBaseField {
  type: 'slot';
  allow?: string[];
  disallow?: string[];
}

export interface CraftObjectField extends CraftBaseField {
  type: 'object';
  objectFields: Record<string, BlockField>;
}

export interface CraftArrayField extends CraftBaseField {
  type: 'array';
  arrayFields: Record<string, BlockField>;
  defaultItemProps?: Record<string, any> | ((index: number) => Record<string, any>);
  getItemSummary?: (item: any, index?: number) => string;
  max?: number;
  min?: number;
}

export interface CraftCustomField<T = any> extends CraftBaseField {
  type: 'custom';
  render: (props: {
    field: CraftCustomField<T>;
    name: string;
    value: T;
    onChange: (value: T) => void;
    readOnly?: boolean;
  }) => React.ReactElement;
}

export type BlockField =
  | CraftTextField
  | CraftTextareaField
  | CraftNumberField
  | CraftSelectField
  | CraftRadioField
  | CraftSlotField
  | CraftObjectField
  | CraftArrayField
  | CraftCustomField<any>;

export type CustomField<T = any> = CraftCustomField<T>;

export interface CraftRenderContext {
  isEditing?: boolean;
  metadata?: Record<string, any>;
  renderDropZone?: (opts: { zone: string; allow?: string[]; disallow?: string[]; className?: string }) => React.ReactNode;
}

export interface ComponentConfig<Props extends Record<string, any> = Record<string, any>> {
  label?: string;
  inline?: boolean;
  fields?: Record<string, BlockField | any>;
  defaultProps?: Partial<Props> & Record<string, any>;
  resolveFields?: (data: any, params?: any) => Record<string, BlockField | any>;
  resolveData?: (data: any, params?: any) => any;
  render: (props: Props & {
    id?: string;
    puck?: CraftRenderContext;
    craft?: CraftRenderContext;
    [key: string]: any;
  }) => React.ReactElement | null;
}

export interface CraftCategory {
  title?: string;
  components?: string[];
  defaultExpanded?: boolean;
  visible?: boolean;
}

export interface Config<Components extends Record<string, any> = Record<string, any>> {
  root?: {
    label?: string;
    fields?: Record<string, BlockField | any>;
    defaultProps?: Record<string, any>;
    render: (props: any) => React.ReactElement | null;
  };
  categories?: Record<string, CraftCategory>;
  components: Record<string, ComponentConfig<any>>;
}

export interface ViewportConfig {
  width: number | string;
  height?: number | string;
  label?: string;
  icon?: React.ReactNode;
}

export type Viewports = ViewportConfig[];

export interface CraftSerializedNode {
  type: { resolvedName: string };
  isCanvas: boolean;
  props: Record<string, any>;
  displayName?: string;
  custom?: Record<string, any>;
  hidden?: boolean;
  nodes: string[];
  linkedNodes: Record<string, string>;
  parent: string | null;
}

export type CraftSerializedNodes = Record<string, CraftSerializedNode>;

export interface CraftContextBridgeValue {
  isEditing: boolean;
  metadata: Record<string, any>;
  selectedNodeId: string | null;
  getSelectedNodeProps: () => Record<string, any> | null;
  updateNodeProp: (nodeId: string, propKey: string, value: any) => void;
  updateSelectedNodeProps: (patch: Record<string, any>) => void;
}
