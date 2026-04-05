import {
  defaultHighlightStyle,
  StreamLanguage,
  syntaxHighlighting,
} from '@codemirror/language';
import { yaml } from '@codemirror/legacy-modes/mode/yaml';
import CodeMirror from '@uiw/react-codemirror';
import React from 'react';

interface CodeEditorProps {
  onChange?: (value: string) => void;
  theme?: any;
  value?: string;
  [key: string]: any;
}

const CodeEditor: React.FC<CodeEditorProps> = ({ onChange = () => {}, theme, value, ...rest }) => {
  console.log(defaultHighlightStyle);

  return (
    <CodeMirror
      extensions={[
        StreamLanguage.define(yaml),
        syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
      ]}
      onChange={(newValue: string) => onChange(newValue)}
      theme={theme}
      value={value}
      {...rest}
    />
  );
};

export default CodeEditor;
