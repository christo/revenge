import {FileUpload} from "@mui/icons-material";
import {Box, Typography} from "@mui/material";
import React, {DragEvent, useRef, useState} from "react";

const BYTES_PER_MB = 1024 * 1024;

/**
 * Describes why a file cannot be accepted, or returns undefined if it is acceptable.
 * Extension matching is case-insensitive.
 */
export function fileProblem(file: File, types: string[], maxSizeMb: number): string | undefined {
  const dot = file.name.lastIndexOf(".");
  const extension = dot === -1 ? "" : file.name.slice(dot + 1).toLowerCase();
  let problem: string | undefined;
  if (!types.includes(extension)) {
    problem = `unsupported file type: ${file.name}`;
  } else if (file.size > maxSizeMb * BYTES_PER_MB) {
    problem = `file larger than ${maxSizeMb} MB: ${file.name}`;
  }
  return problem;
}

/**
 * Click-to-browse or drag-and-drop target for a single file.
 * Calls handleFile only for files with an accepted extension within the size limit.
 */
export function DropZone(props: {
  types: string[],
  maxSizeMb: number,
  handleFile: (f: File) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string>();

  const accept = (file: File | undefined) => {
    if (file) {
      const problem = fileProblem(file, props.types, props.maxSizeMb);
      setError(problem);
      if (!problem) {
        props.handleFile(file);
      }
    }
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    accept(e.dataTransfer.files[0]);
  };

  return <Box className={dragging ? "dropZoneActual dropZoneDragging" : "dropZoneActual"}
              onClick={() => inputRef.current?.click()}
              onDragOver={(e: DragEvent) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}>
    <FileUpload/>
    <Typography>{error ?? (dragging ? "Drop here" : "Upload or drop a file right here")}</Typography>
    <input ref={inputRef}
           type="file"
           hidden
           accept={props.types.map(t => `.${t}`).join(",")}
           onChange={e => {
             accept(e.target.files?.[0]);
             e.target.value = "";
           }}/>
  </Box>;
}
