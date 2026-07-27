export { generateFieldValue } from './form-inspector';

/** Synthetic realistic values for exploratory form fills */
export class DataGenerator {
  city(): string {
    return 'Agra';
  }
  email(): string {
    return 'explorer@qaforge.test';
  }
  productQuery(): string {
    return 'wireless headphones';
  }
}
