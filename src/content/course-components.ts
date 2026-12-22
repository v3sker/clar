/**
 * Course-specific MDX components (ARCHITECTURE.md §3.4).
 *
 * A course that ships instruments exports them from
 * `content/courses/<id>/components/index.ts(x)` and is registered here with a
 * static import (bundlers need static paths). content:check fails if a course
 * has a components/index file that is not registered.
 *
 *   import * as cryptography from "@content/courses/cryptography/components";
import * as webDevelopmentPhp from "@content/courses/web-development-php/components";
 *   export const courseComponents = { cryptography, "web-development-php": webDevelopmentPhp };
 */
import type { MdxComponents } from "./mdx";
import * as cryptography from "@content/courses/cryptography/components";
import * as webDevelopmentPhp from "@content/courses/web-development-php/components";

export const courseComponents: Record<string, MdxComponents> = { cryptography, "web-development-php": webDevelopmentPhp };
