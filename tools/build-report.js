/**
 * @fileoverview Report generator stub for Phase 8.
 * Will compile docs/report.md into docs/PHYSESCS_Project_Report.docx using the `docx` package.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
    AlignmentType,
    BorderStyle,
    Document,
    Footer,
    Header,
    HeadingLevel,
    LevelFormat,
    Packer,
    PageBreak,
    PageNumber,
    Paragraph,
    ShadingType,
    TabStopPosition,
    TabStopType,
    TextRun,
    UnderlineType
} from 'docx';

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPORT_SOURCE = path.resolve(CURRENT_DIR, '..', 'docs', 'report.md');
const OUTPUT_FILE = path.resolve(CURRENT_DIR, '..', 'docs', 'PHYSESCS_Project_Report.docx');

if (!fs.existsSync(REPORT_SOURCE)) {
    console.error(`Report source not found: ${REPORT_SOURCE}`);
    process.exit(1);
}

const markdown = fs.readFileSync(REPORT_SOURCE, 'utf8');
const sourceLines = markdown.replace(/\r\n/g, '\n').split('\n');

function cleanInlineText(text) {
    return text.replace(/^\s+|\s+$/g, '')
        .replace(/\\times/g, '×')
        .replace(/\\div/g, '÷')
        .replace(/\\degree/g, '°')
        .replace(/\\operatorname\{atan2\}/g, 'atan2')
        .replace(/\\sqrt/g, '√')
        .replace(/\\frac/g, 'fraction')
        .replace(/\\theta/g, 'θ')
        .replace(/\\phi/g, 'φ')
        .replace(/\\omega/g, 'ω')
        .replace(/\\alpha/g, 'α')
        .replace(/\\tau/g, 'τ')
        .replace(/\\vec/g, '')
        .replace(/\$+/g, '')
        .replace(/\^?\{([^{}]+)\}/g, '$1')
        .replace(/[_{}]/g, '');
}

function inlineRuns(text) {
    const runs = [];
    const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\$[^$]+\$)/g;
    let cursor = 0;
    let match;

    while ((match = pattern.exec(text)) !== null) {
        if (match.index > cursor) {
            runs.push(new TextRun({ text: cleanInlineText(text.slice(cursor, match.index)) }));
        }

        const token = match[0];
        if (token.startsWith('**')) {
            runs.push(new TextRun({ text: cleanInlineText(token.slice(2, -2)), bold: true }));
        } else if (token.startsWith('`')) {
            runs.push(new TextRun({
                text: token.slice(1, -1),
                font: 'Courier New',
                size: 18,
                shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'EDEDED' }
            }));
        } else {
            runs.push(new TextRun({ text: cleanInlineText(token), italics: true, font: 'Cambria Math', size: 20 }));
        }
        cursor = match.index + token.length;
    }

    if (cursor < text.length) {
        runs.push(new TextRun({ text: cleanInlineText(text.slice(cursor)) }));
    }
    return runs;
}

const children = [];

children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 1800, after: 300 },
    children: [new TextRun({ text: 'PHYSESCS', bold: true, size: 48, color: '392726' })]
}));
children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 160 },
    children: [new TextRun({ text: 'Interactive Physics 101 Game', bold: true, size: 32, color: '6A463B' })]
}));
children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 400 },
    children: [new TextRun({ text: 'Project Report', size: 26, italics: true, color: 'C35B26' })]
}));
children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 220, after: 220 },
    border: { bottom: { color: 'DFBB24', style: BorderStyle.SINGLE, size: 20, space: 1 } },
    children: [new TextRun({ text: 'Enter • Shift • Ctrl', bold: true, size: 24, color: '392726' })]
}));
children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 600 },
    children: [new TextRun({ text: 'Physics 101 Mechanics Project', size: 22 })]
}));
children.push(new Paragraph({ pageBreakBefore: true }));

children.push(new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 100, after: 180 },
    children: [new TextRun({ text: 'Table of Contents', bold: true, size: 30 })]
}));
children.push(new Paragraph({
    children: [new TextRun({
        text: 'Right-click this field in Microsoft Word and select “Update Field” to generate page numbers.',
        italics: true,
        color: '666666'
    })]
}));

const tocInstructions = sourceLines
    .filter((line) => /^## /.test(line) || /^### /.test(line))
    .map((line) => line.replace(/^#+\s*/, ''));
for (const heading of tocInstructions) {
    const level = sourceLines.find((line) => line.replace(/^#+\s*/, '') === heading)?.startsWith('### ') ? 1 : 0;
    children.push(new Paragraph({
        indent: { left: level * 360 },
        spacing: { after: 80 },
        children: [new TextRun({ text: heading, color: '392726' })]
    }));
}
children.push(new Paragraph({ pageBreakBefore: true }));

let inCodeBlock = false;
let codeLines = [];
let skippedFirstTitle = false;

function flushCodeBlock() {
    if (codeLines.length === 0) return;
    for (const codeLine of codeLines) {
        children.push(new Paragraph({
            spacing: { before: 0, after: 0 },
            shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F4F1EC' },
            indent: { left: 240, right: 240 },
            children: [new TextRun({ text: codeLine || ' ', font: 'Courier New', size: 18 })]
        }));
    }
    codeLines = [];
}

for (let i = 0; i < sourceLines.length; i += 1) {
    const line = sourceLines[i];

    if (line.startsWith('```')) {
        if (inCodeBlock) {
            flushCodeBlock();
            inCodeBlock = false;
        } else {
            inCodeBlock = true;
        }
        continue;
    }

    if (inCodeBlock) {
        codeLines.push(line);
        continue;
    }

    if (!line.trim()) continue;

    if (line.startsWith('# ')) {
        if (!skippedFirstTitle) {
            skippedFirstTitle = true;
            continue;
        }
        children.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: inlineRuns(line.slice(2)) }));
        continue;
    }

    if (line.startsWith('## ')) {
        children.push(new Paragraph({
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 260, after: 120 },
            children: inlineRuns(line.slice(3))
        }));
        continue;
    }

    if (line.startsWith('### ')) {
        children.push(new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 180, after: 80 },
            children: inlineRuns(line.slice(4))
        }));
        continue;
    }

    if (/^\[Figure \d+\./.test(line)) {
        children.push(new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 180, after: 220 },
            border: { top: { color: 'D4872F', style: BorderStyle.DOTTED, size: 6, space: 4 } },
            children: [new TextRun({ text: cleanInlineText(line), bold: true, italics: true, color: '6A463B' })]
        }));
        continue;
    }

    if (line.startsWith('- ')) {
        children.push(new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 70 },
            children: inlineRuns(line.slice(2))
        }));
        continue;
    }

    const numberedMatch = /^\d+\.\s+(.*)$/.exec(line);
    if (numberedMatch) {
        children.push(new Paragraph({
            numbering: { reference: 'report-numbering', level: 0 },
            spacing: { after: 70 },
            children: inlineRuns(numberedMatch[1])
        }));
        continue;
    }

    if (line.startsWith('**File') || line.startsWith('**Physics') || line.startsWith('**Major')) {
        children.push(new Paragraph({
            spacing: { before: 80, after: 80 },
            children: inlineRuns(line)
        }));
        continue;
    }

    children.push(new Paragraph({
        spacing: { after: 120 },
        line: 276,
        children: inlineRuns(line)
    }));
}

flushCodeBlock();

const doc = new Document({
    styles: {
        default: {
            document: {
                run: { font: 'Aptos', size: 22, color: '392726' },
                paragraph: { spacing: { after: 120, line: 276 } }
            }
        },
        paragraphStyles: [
            {
                id: 'Heading1',
                name: 'Heading 1',
                basedOn: 'Normal',
                next: 'Normal',
                quickFormat: true,
                run: { font: 'Aptos Display', size: 32, bold: true, color: '392726' },
                paragraph: { spacing: { before: 260, after: 120, keepNext: true } }
            },
            {
                id: 'Heading2',
                name: 'Heading 2',
                basedOn: 'Normal',
                next: 'Normal',
                quickFormat: true,
                run: { font: 'Aptos Display', size: 26, bold: true, color: '6A463B' },
                paragraph: { spacing: { before: 180, after: 80, keepNext: true } }
            }
        ]
    },
    numbering: {
        config: [{
            reference: 'report-numbering',
            levels: [{
                level: 0,
                format: LevelFormat.DECIMAL,
                text: '%1.',
                alignment: AlignmentType.START,
                style: { paragraph: { indent: { left: 720, hanging: 360 } } }
            }]
        }]
    },
    sections: [{
        properties: {
            page: {
                size: { width: 12240, height: 15840 },
                margin: { top: 900, right: 900, bottom: 900, left: 900 }
            }
        },
        headers: {
            default: new Header({
                children: [new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    children: [new TextRun({ text: 'PHYSESCS — Interactive Physics 101 Game', size: 16, color: '6A463B', italics: true })]
                })]
            })
        },
        footers: {
            default: new Footer({
                children: [new Paragraph({
                    alignment: AlignmentType.CENTER,
                    tabStops: [{ type: TabStopType.RIGHT, position: TabStopPosition.MAX }],
                    children: [
                        new TextRun({ text: 'PHYSESCS Project Report', size: 16, color: '777777' }),
                        new TextRun({ text: '\tPage ', size: 16, color: '777777' }),
                        new TextRun({ children: [PageNumber.CURRENT], size: 16, color: '777777' })
                    ]
                })]
            })
        },
        children
    }]
});

await Packer.toBuffer(doc).then((buffer) => {
    fs.writeFileSync(OUTPUT_FILE, buffer);
    console.log(`Generated: ${OUTPUT_FILE}`);
});
