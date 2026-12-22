/** PHP in Node, for tests: the same engine the reader's browser runs. */
import { PhpNode } from "php-wasm/PhpNode";
import { PHP_VERSION } from "./runtime";
import { createEngine, type PhpRuntime } from "./engine";

export const createNodeRunner = () => createEngine(new PhpNode({ version: PHP_VERSION }) as unknown as PhpRuntime);
