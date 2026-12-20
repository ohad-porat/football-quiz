/**
 * Validate the shipped content DB and print a slice report.
 *
 * Usage: npm run content:validate
 */
import { CONTENT_DB_PATH } from './paths';
import { formatValidationReport, validateContentDb } from './validate';

const report = validateContentDb(CONTENT_DB_PATH);
console.log(formatValidationReport(report));
if (!report.ok) {
  process.exitCode = 1;
}
