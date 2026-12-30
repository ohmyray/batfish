import type { BatfishConfig } from '@israyyo/batfish-types';

import path from 'path';
import mkdirp from 'mkdirp';
import writeFileIfChanged from '../../shared/fs/write-file-if-changed';
import chalk from 'chalk';
import pTry from 'p-try';
import constants from '../../shared/constants';
import errorTypes from '../../shared/errors/error-types';
import { kebabCase } from '../../shared/utils/helpers';

// Write the return value of each data selector to a module in the data
// subdirectory of the temporary directory. This directory is aliased by Webpack
// so these modules can be imported from `@israyyo/batfish/data/*`.
// Return Promise resolves with an array of filenames for the data modules that
// were written.
function writeDataModules(batfishConfig: BatfishConfig, siteData: any) {
  return pTry(() => {
    const dataOutputDirectory = path.join(
      batfishConfig.temporaryDirectory,
      constants.DATA_DIRECTORY
    );

    // Returned Promise resolves with the filename of the data module.
    const createSingleDataModule = (dataSelector: any, id: any) => {
      const data = dataSelector(siteData);

      let dataString;
      try {
        dataString = JSON.stringify(data);
      } catch (jsonParseError) {
        throw new errorTypes.ConfigFatalError(
          `Could not parse return value of data selector ${chalk.yellow(
            id
          )} as JSON. Data selectors must return JSON.`
        );
      }

      const code = `export default ${dataString};`;
      const filename = path.join(dataOutputDirectory, `${kebabCase(id)}.js`);
      return writeFileIfChanged(filename, code).then(() => filename);
    };

    const dataSelectors = batfishConfig.dataSelectors;
    if (!dataSelectors) {
      return [];
    }
    return mkdirp(dataOutputDirectory).then(() => {
      return Promise.all(
        Object.keys(dataSelectors).map((id) => {
          return createSingleDataModule(dataSelectors[id], id);
        })
      );
    });
  });
}

export default writeDataModules;
