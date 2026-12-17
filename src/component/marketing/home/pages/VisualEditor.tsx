'use client';

import React, { useState } from 'react';
import { IconType } from 'react-icons';
import {
  FiColumns,
  FiLayout,
  FiSquare,
  FiMaximize2,
  FiTrash2,
  FiPlus,
  FiMove,
  FiArrowUp,
  FiArrowDown,
  FiType,
  FiEdit2,
} from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';

type LayoutElementType = 'row' | 'columns' | 'container' | 'section';

interface LayoutTemplate {
  type: LayoutElementType;
  label: string;
  icon: IconType;
  columns: number;
}

interface ColumnBox {
  id: string;
  placeholder: string;
  text: string;
}

interface CanvasElement {
  id: string;
  label: string;
  columns: ColumnBox[];
}

const LAYOUT_ELEMENTS: LayoutTemplate[] = [
  { type: 'row', label: 'Row', icon: FiLayout, columns: 2 },
  { type: 'columns', label: 'Columns', icon: FiColumns, columns: 3 },
  { type: 'container', label: 'Container', icon: FiSquare, columns: 1 },
  { type: 'section', label: 'Section', icon: FiMaximize2, columns: 1 },
];

const VisualEditor: React.FC = () => {
  const { t } = useTranslation('common');
  const [elements, setElements] = useState<CanvasElement[]>([
    {
      id: 'el-1',
      label: 'Row',
      columns: [
        { id: 'col-1', placeholder: 'Column 1', text: '' },
        { id: 'col-2', placeholder: 'Column 2', text: '' },
      ],
    },
    {
      id: 'el-2',
      label: 'Row',
      columns: [
        { id: 'col-3', placeholder: 'Column 1', text: '' },
        { id: 'col-4', placeholder: 'Column 2', text: '' },
        { id: 'col-5', placeholder: 'Column 3', text: '' },
      ],
    },
  ]);

  const [draggedItem, setDraggedItem] = useState<LayoutTemplate | null>(null);
  const [draggedTextTool, setDraggedTextTool] = useState<boolean>(false);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [isOverDropZone, setIsOverDropZone] = useState<boolean>(false);
  const [editingBoxId, setEditingBoxId] = useState<string | null>(null);
  const [hoveredBoxId, setHoveredBoxId] = useState<string | null>(null);

  const createElementFromTemplate = (item: LayoutTemplate): CanvasElement => ({
    id: `el-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label: item.label,
    columns: Array.from({ length: item.columns }, (_, i) => ({
      id: `col-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 5)}`,
      placeholder: `Column ${i + 1}`,
      text: '',
    })),
  });

  // Tap-to-add support for mobile/touch screens
  const handleQuickAdd = (item: LayoutTemplate): void => {
    setElements((prev) => [...prev, createElementFromTemplate(item)]);
  };

  // Start dragging a new layout element from the sidebar/top bar
  const handleSidebarDragStart = (
    e: React.DragEvent<HTMLDivElement>,
    item: LayoutTemplate
  ): void => {
    setDraggedItem(item);
    setDraggedTextTool(false);
    setDraggedIndex(null);
    e.dataTransfer.effectAllowed = 'copy';
  };

  // Start dragging the "Text" block from the sidebar
  const handleTextToolDragStart = (
    e: React.DragEvent<HTMLDivElement>
  ): void => {
    setDraggedTextTool(true);
    setDraggedItem(null);
    setDraggedIndex(null);
    e.dataTransfer.effectAllowed = 'copy';
  };

  // Start dragging an existing element on the canvas to reorder
  const handleCanvasDragStart = (
    e: React.DragEvent<HTMLDivElement>,
    index: number
  ): void => {
    // Prevent row drag if user is actively typing inside a textarea
    if (editingBoxId) {
      e.preventDefault();
      return;
    }
    setDraggedIndex(index);
    setDraggedItem(null);
    setDraggedTextTool(false);
    e.dataTransfer.effectAllowed = 'move';
  };

  // Drop onto the bottom dashed zone or canvas
  const handleDrop = (
    e: React.DragEvent<HTMLElement>,
    targetIndex: number = elements.length
  ): void => {
    e.preventDefault();
    e.stopPropagation();

    if (draggedItem) {
      const newElement = createElementFromTemplate(draggedItem);
      const updated = [...elements];
      updated.splice(targetIndex, 0, newElement);
      setElements(updated);
    } else if (draggedTextTool) {
      // Dropping "Text" on canvas creates a 1-column text block ready to type
      const textBlock: CanvasElement = {
        id: `el-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label: 'Text Block',
        columns: [
          {
            id: `col-${Date.now()}`,
            placeholder: 'Write your text here...',
            text: t('New text block — click to edit'),
          },
        ],
      };
      const updated = [...elements];
      updated.splice(targetIndex, 0, textBlock);
      setElements(updated);
      setEditingBoxId(textBlock.columns[0].id);
    } else if (draggedIndex !== null && draggedIndex !== targetIndex) {
      const updated = [...elements];
      const [moved] = updated.splice(draggedIndex, 1);
      const insertIndex =
        draggedIndex < targetIndex ? targetIndex - 1 : targetIndex;
      updated.splice(insertIndex, 0, moved);
      setElements(updated);
    }

    resetDragState();
  };

  // Drop "Text" tool directly inside an individual Column Box
  const handleBoxDrop = (
    e: React.DragEvent<HTMLDivElement>,
    elementId: string,
    boxId: string
  ): void => {
    if (!draggedTextTool) return;
    e.preventDefault();
    e.stopPropagation();

    setElements((prev) =>
      prev.map((el) =>
        el.id === elementId
          ? {
            ...el,
            columns: el.columns.map((col) =>
              col.id === boxId
                ? {
                  ...col,
                  text: col.text || t('Type your text here...'),
                }
                : col
            ),
          }
          : el
      )
    );
    setEditingBoxId(boxId);
    resetDragState();
  };

  const resetDragState = (): void => {
    setDraggedItem(null);
    setDraggedTextTool(false);
    setDraggedIndex(null);
    setIsOverDropZone(false);
    setHoveredBoxId(null);
  };

  const updateBoxText = (
    elementId: string,
    boxId: string,
    value: string
  ): void => {
    setElements((prev) =>
      prev.map((el) =>
        el.id === elementId
          ? {
            ...el,
            columns: el.columns.map((col) =>
              col.id === boxId ? { ...col, text: value } : col
            ),
          }
          : el
      )
    );
  };

  const moveElement = (index: number, direction: 'up' | 'down'): void => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= elements.length) return;
    const updated = [...elements];
    const [moved] = updated.splice(index, 1);
    updated.splice(targetIndex, 0, moved);
    setElements(updated);
  };

  const addColumn = (id: string): void => {
    setElements((prev) =>
      prev.map((el) =>
        el.id === id && el.columns.length < 4
          ? {
            ...el,
            columns: [
              ...el.columns,
              {
                id: `col-${Date.now()}-${el.columns.length}`,
                placeholder: `Column ${el.columns.length + 1}`,
                text: '',
              },
            ],
          }
          : el
      )
    );
  };

  const removeElement = (id: string): void => {
    setElements((prev) => prev.filter((el) => el.id !== id));
  };

  const getGridColsClass = (count: number): string => {
    switch (count) {
      case 1:
        return 'grid-cols-1';
      case 2:
        return 'grid-cols-1 sm:grid-cols-2';
      case 3:
        return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';
      default:
        return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';
    }
  };

  return (
    <div className="min-h-screen bg-white text-slate-700 flex flex-col md:flex-row font-sans select-none">
      {/* Sidebar / Mobile Top Palette */}
      <aside className="w-full md:w-64 lg:w-72 bg-slate-50 border-b md:border-b-0 md:border-r border-slate-200 p-4 sm:p-5 flex flex-col shrink-0 md:sticky md:top-0 md:h-screen overflow-y-auto">
        <div className="flex items-center justify-between md:justify-center mb-3 sm:mb-4">
          <h2 className="text-sm font-medium text-slate-600">
            {t("Layout Elements")}</h2>
          <span className="text-[11px] text-slate-400 md:hidden">
            {t("Tap or drag")}</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-1 gap-2.5 sm:gap-3">
          {LAYOUT_ELEMENTS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.type}
                draggable
                onClick={() => handleQuickAdd(item)}
                onDragStart={(e) => handleSidebarDragStart(e, item)}
                onDragEnd={resetDragState}
                className="w-full py-2.5 sm:py-3.5 px-3 sm:px-4 bg-white border border-slate-400 rounded-md shadow-xs flex items-center justify-center gap-2 text-xs sm:text-sm font-medium text-slate-700 cursor-grab active:cursor-grabbing hover:border-slate-700 hover:shadow-sm active:scale-[0.98] transition"
              >
                <Icon className="w-4 h-4 text-slate-500 shrink-0" />
                <span className="truncate">{t(item.label)}</span>
              </div>
            );
          })}
        </div>

        {/* Content / Text Element Section */}
        <div className="mt-4 pt-4 border-t border-slate-200">
          <h3 className="text-center text-xs font-medium text-slate-500 mb-2.5">
            {t("Content Elements")}</h3>
          <div
            draggable
            onDragStart={handleTextToolDragStart}
            onDragEnd={resetDragState}
            onClick={() => {
              const textBlock: CanvasElement = {
                id: `el-${Date.now()}`,
                label: 'Text Block',
                columns: [
                  {
                    id: `col-${Date.now()}`,
                    placeholder: 'Write your text here...',
                    text: '',
                  },
                ],
              };
              setElements((prev) => [...prev, textBlock]);
              setEditingBoxId(textBlock.columns[0].id);
            }}
            className="w-full py-2.5 sm:py-3 px-4 bg-white border border-slate-400 rounded-md shadow-xs flex items-center justify-center gap-2 text-xs sm:text-sm font-medium text-slate-700 cursor-grab active:cursor-grabbing hover:border-slate-700 hover:shadow-sm transition"
          >
            <FiType className="w-4 h-4 text-slate-500 shrink-0" />
            <span>{t("Add Text")}</span>
          </div>
        </div>

        <p className="hidden md:block mt-5 text-xs text-slate-400 text-center leading-relaxed">
          {t("Click any box on the canvas to write directly, or drag")}{' '}
          <strong className="font-medium text-slate-500">{t("Add Text")}</strong> {t("into a column.")}</p>
      </aside>

      {/* Main Canvas */}
      <main
        className="flex-1 p-3 sm:p-6 bg-white overflow-y-auto"
        onDragOver={(e: React.DragEvent<HTMLElement>) => e.preventDefault()}
        onDrop={(e) => handleDrop(e, elements.length)}
      >
        <div className="max-w-4xl mx-auto border border-slate-200 rounded-md p-3 sm:p-5 min-h-[460px] sm:min-h-[560px] space-y-3 sm:space-y-4">
          {elements.map((el, index) => (
            <div
              key={el.id}
              draggable={!editingBoxId}
              onDragStart={(e) => handleCanvasDragStart(e, index)}
              onDragOver={(e: React.DragEvent<HTMLDivElement>) =>
                e.preventDefault()
              }
              onDrop={(e) => handleDrop(e, index)}
              className={`group bg-slate-50/80 border border-slate-300 rounded p-3 sm:p-4 transition ${draggedIndex === index ? 'opacity-40' : 'opacity-100'
                }`}
            >
              {/* Row / Block Header */}
              <div className="flex items-center justify-between gap-2 mb-2.5 sm:mb-3">
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <FiMove className="w-3.5 h-3.5 cursor-grab text-slate-400 shrink-0" />
                  <span>{t(el.label)}</span>
                </div>

                <div className="flex items-center gap-1 sm:gap-1.5 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition">
                  <button
                    type="button"
                    onClick={() => moveElement(index, 'up')}
                    disabled={index === 0}
                    className="p-1 rounded bg-white border border-slate-300 text-slate-500 hover:bg-slate-100 disabled:opacity-30 md:hidden"
                    title={t("Move Up")}
                  >
                    <FiArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveElement(index, 'down')}
                    disabled={index === elements.length - 1}
                    className="p-1 rounded bg-white border border-slate-300 text-slate-500 hover:bg-slate-100 disabled:opacity-30 md:hidden"
                    title={t("Move Down")}
                  >
                    <FiArrowDown className="w-3 h-3" />
                  </button>
                  {el.columns.length < 4 && (
                    <button
                      type="button"
                      onClick={() => addColumn(el.id)}
                      className="text-[11px] flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-slate-300 text-slate-600 hover:bg-slate-100"
                      title={t("Add Column")}
                    >
                      <FiPlus className="w-3 h-3" /> {t("Col")}</button>
                  )}
                  <button
                    type="button"
                    onClick={() => removeElement(el.id)}
                    className="p-1 rounded bg-white border border-slate-300 text-slate-500 hover:text-secondary hover:border-secondary/40"
                    title={t("Remove")}
                  >
                    <FiTrash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* Inner Editable Columns Grid */}
              <div
                className={`grid gap-2.5 sm:gap-3 ${getGridColsClass(
                  el.columns.length
                )}`}
              >
                {el.columns.map((box) => {
                  const isEditing = editingBoxId === box.id;
                  const isHoveredForText =
                    draggedTextTool && hoveredBoxId === box.id;

                  return (
                    <div
                      key={box.id}
                      onClick={() => setEditingBoxId(box.id)}
                      onDragOver={(e) => {
                        if (draggedTextTool) {
                          e.preventDefault();
                          e.stopPropagation();
                          setHoveredBoxId(box.id);
                        }
                      }}
                      onDragLeave={() => {
                        if (hoveredBoxId === box.id) setHoveredBoxId(null);
                      }}
                      onDrop={(e) => handleBoxDrop(e, el.id, box.id)}
                      className={`relative bg-white border rounded min-h-[84px] sm:min-h-[104px] p-3 flex flex-col justify-center transition cursor-text ${isEditing
                          ? 'border-slate-700 ring-2 ring-slate-200'
                          : isHoveredForText
                            ? 'border-dashed border-slate-700 bg-slate-50'
                            : 'border-slate-300 hover:border-slate-400'
                        }`}
                    >
                      {isEditing ? (
                        <textarea
                          autoFocus
                          rows={3}
                          value={box.text}
                          placeholder={`${t('Write inside')} ${box.placeholder.startsWith('Column ') ? `${t('Column')} ${box.placeholder.slice(7)}` : t(box.placeholder)}...`}
                          onChange={(e) =>
                            updateBoxText(el.id, box.id, e.target.value)
                          }
                          onBlur={() => setEditingBoxId(null)}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') setEditingBoxId(null);
                          }}
                          className="w-full h-full resize-none bg-transparent text-xs sm:text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none select-text"
                        />
                      ) : box.text.trim() ? (
                        <div className="w-full text-left text-xs sm:text-sm text-slate-700 whitespace-pre-wrap break-words">
                          {box.text}
                        </div>
                      ) : (
                        <div className="flex items-center justify-center gap-1.5 text-xs text-slate-400">
                          <span>{box.placeholder.startsWith('Column ') ? `${t('Column')} ${box.placeholder.slice(7)}` : t(box.placeholder)}</span>
                          <FiEdit2 className="w-3 h-3 opacity-60" />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Bottom Dashed Drop Zone */}
          <div
            onDragOver={(e: React.DragEvent<HTMLDivElement>) => {
              e.preventDefault();
              setIsOverDropZone(true);
            }}
            onDragLeave={() => setIsOverDropZone(false)}
            onDrop={(e) => handleDrop(e, elements.length)}
            className={`h-20 sm:h-24 rounded border-2 border-dashed flex items-center justify-center text-xs text-center px-4 transition ${isOverDropZone || draggedItem || draggedTextTool
                ? 'border-slate-500 bg-slate-50 text-slate-600 font-medium'
                : 'border-slate-400 text-slate-400 md:text-transparent'
              }`}
          >
            {t("Drop or tap an element to add here")}</div>
        </div>
      </main>
    </div>
  );
};

export default VisualEditor;