// Runs a small neural network from a .tflite file, in plain TypeScript.
//
// The usual libraries for this are a 14 MB download, too much for a phone with
// slow internet. Our two models are 0.25 MB each and use only the few steps
// below. Every step works on numbers in the order: row, column, channel.

interface Tensor {
  data: Float32Array;
  shape: number[];
}

type Step = (inputs: Tensor[]) => Float32Array;

export interface Model {
  // Gives one list of numbers for every output of the model.
  run: (input: Float32Array) => Float32Array[];
}

// A .tflite file is a "FlatBuffer": tables whose fields may be left out.
class Table {
  private readonly view: DataView;
  private readonly at: number;
  private readonly fields: number;

  constructor(view: DataView, at: number) {
    this.view = view;
    this.at = at;
    this.fields = at - view.getInt32(at, true);
  }

  static root(view: DataView): Table {
    return new Table(view, view.getUint32(0, true));
  }

  private find(field: number): number | null {
    const place = 4 + 2 * field;
    if (place >= this.view.getUint16(this.fields, true)) return null;
    const offset = this.view.getUint16(this.fields + place, true);
    return offset === 0 ? null : this.at + offset;
  }

  private follow(field: number): number | null {
    const at = this.find(field);
    return at === null ? null : at + this.view.getUint32(at, true);
  }

  int(field: number): number {
    const at = this.find(field);
    return at === null ? 0 : this.view.getInt32(at, true);
  }

  byte(field: number): number {
    const at = this.find(field);
    return at === null ? 0 : this.view.getInt8(at);
  }

  table(field: number): Table | null {
    const at = this.follow(field);
    return at === null ? null : new Table(this.view, at);
  }

  tables(field: number): Table[] {
    const list = this.follow(field);
    if (list === null) return [];
    return Array.from({ length: this.view.getUint32(list, true) }, (_, i) => {
      const at = list + 4 + 4 * i;
      return new Table(this.view, at + this.view.getUint32(at, true));
    });
  }

  ints(field: number): number[] {
    const list = this.follow(field);
    if (list === null) return [];
    return Array.from({ length: this.view.getUint32(list, true) }, (_, i) => this.view.getInt32(list + 4 + 4 * i, true));
  }

  bytes(field: number): DataView | null {
    const list = this.follow(field);
    if (list === null) return null;
    return new DataView(this.view.buffer, this.view.byteOffset + list + 4, this.view.getUint32(list, true));
  }
}

const FLOAT32 = 0;
const FLOAT16 = 1;
const INT32 = 2;

function fromFloat16(bits: number): number {
  const sign = bits & 0x8000 ? -1 : 1;
  const exponent = (bits >> 10) & 0x1f;
  const fraction = bits & 0x3ff;
  if (exponent === 0) return sign * fraction * 2 ** -24;
  return sign * (1 + fraction / 1024) * 2 ** (exponent - 15);
}

function readNumbers(bytes: DataView, type: number): Float32Array {
  if (type === FLOAT16) {
    return Float32Array.from({ length: bytes.byteLength / 2 }, (_, i) => fromFloat16(bytes.getUint16(2 * i, true)));
  }
  if (type === FLOAT32) {
    return Float32Array.from({ length: bytes.byteLength / 4 }, (_, i) => bytes.getFloat32(4 * i, true));
  }
  if (type === INT32) {
    return Float32Array.from({ length: bytes.byteLength / 4 }, (_, i) => bytes.getInt32(4 * i, true));
  }
  throw new Error(`Unknown number type ${type} in the model`);
}

const count = (shape: number[]) => shape.reduce((total, length) => total * length, 1);

function activate(data: Float32Array, kind: number): Float32Array {
  if (kind === 0) return data;
  if (kind !== 1 && kind !== 3) throw new Error(`Unknown activation ${kind} in the model`);
  const highest = kind === 3 ? 6 : Infinity;
  for (let i = 0; i < data.length; i++) data[i] = Math.min(highest, Math.max(0, data[i]!));
  return data;
}

// Empty cells that the model expects before the first row or column.
function before(input: number, output: number, filter: number, stride: number, padding: number): number {
  const VALID = 1;
  return padding === VALID ? 0 : Math.max(0, (output - 1) * stride + filter - input) >> 1;
}

interface Window {
  padding: number;
  strideX: number;
  strideY: number;
  activation: number;
}

function convolve([input, filter, bias]: Tensor[], shape: number[], { padding, strideX, strideY, activation }: Window) {
  const [, inRows, inColumns, inChannels] = input!.shape as [number, number, number, number];
  const [channels, high, wide] = filter!.shape as [number, number, number];
  const [, rows, columns] = shape as [number, number, number];
  const top = before(inRows, rows, high, strideY, padding);
  const left = before(inColumns, columns, wide, strideX, padding);
  const [from, weights] = [input!.data, filter!.data];
  const result = new Float32Array(count(shape));
  let to = 0;
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      for (let channel = 0; channel < channels; channel++) {
        let sum = bias ? bias.data[channel]! : 0;
        for (let y = 0; y < high; y++) {
          const inRow = row * strideY - top + y;
          if (inRow < 0 || inRow >= inRows) continue;
          for (let x = 0; x < wide; x++) {
            const inColumn = column * strideX - left + x;
            if (inColumn < 0 || inColumn >= inColumns) continue;
            const a = (inRow * inColumns + inColumn) * inChannels;
            const b = ((channel * high + y) * wide + x) * inChannels;
            for (let i = 0; i < inChannels; i++) sum += from[a + i]! * weights[b + i]!;
          }
        }
        result[to++] = sum;
      }
    }
  }
  return activate(result, activation);
}

// Like convolve, but every channel is worked on alone.
function convolveEach([input, filter, bias]: Tensor[], shape: number[], { padding, strideX, strideY, activation }: Window) {
  const [, inRows, inColumns] = input!.shape as [number, number, number];
  const [, high, wide, channels] = filter!.shape as [number, number, number, number];
  const [, rows, columns] = shape as [number, number, number];
  const top = before(inRows, rows, high, strideY, padding);
  const left = before(inColumns, columns, wide, strideX, padding);
  const [from, weights] = [input!.data, filter!.data];
  const result = new Float32Array(count(shape));
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const to = (row * columns + column) * channels;
      for (let y = 0; y < high; y++) {
        const inRow = row * strideY - top + y;
        if (inRow < 0 || inRow >= inRows) continue;
        for (let x = 0; x < wide; x++) {
          const inColumn = column * strideX - left + x;
          if (inColumn < 0 || inColumn >= inColumns) continue;
          const a = (inRow * inColumns + inColumn) * channels;
          const b = (y * wide + x) * channels;
          for (let i = 0; i < channels; i++) result[to + i]! += from[a + i]! * weights[b + i]!;
        }
      }
      if (bias) for (let i = 0; i < channels; i++) result[to + i]! += bias.data[i]!;
    }
  }
  return activate(result, activation);
}

// The opposite of convolve: spreads every input cell over several output cells.
function spread([input, filter, bias]: Tensor[], shape: number[], { padding, strideX, strideY }: Window) {
  const [, inRows, inColumns, inChannels] = input!.shape as [number, number, number, number];
  const [channels, high, wide] = filter!.shape as [number, number, number];
  const [, rows, columns] = shape as [number, number, number];
  const top = before(rows, inRows, high, strideY, padding);
  const left = before(columns, inColumns, wide, strideX, padding);
  const result = new Float32Array(count(shape));
  for (let i = 0; i < result.length; i++) result[i] = bias ? bias.data[i % channels]! : 0;
  for (let inRow = 0; inRow < inRows; inRow++) {
    for (let inColumn = 0; inColumn < inColumns; inColumn++) {
      const a = (inRow * inColumns + inColumn) * inChannels;
      for (let y = 0; y < high; y++) {
        const row = inRow * strideY - top + y;
        if (row < 0 || row >= rows) continue;
        for (let x = 0; x < wide; x++) {
          const column = inColumn * strideX - left + x;
          if (column < 0 || column >= columns) continue;
          for (let channel = 0; channel < channels; channel++) {
            const b = ((channel * high + y) * wide + x) * inChannels;
            let sum = 0;
            for (let i = 0; i < inChannels; i++) sum += input!.data[a + i]! * filter!.data[b + i]!;
            result[(row * columns + column) * channels + channel]! += sum;
          }
        }
      }
    }
  }
  return result;
}

function pool({ data, shape: inShape }: Tensor, shape: number[], window: Window, wide: number, high: number, largest: boolean) {
  const [, inRows, inColumns, channels] = inShape as [number, number, number, number];
  const [, rows, columns] = shape as [number, number, number];
  const top = before(inRows, rows, high, window.strideY, window.padding);
  const left = before(inColumns, columns, wide, window.strideX, window.padding);
  const result = new Float32Array(count(shape));
  let to = 0;
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      for (let channel = 0; channel < channels; channel++) {
        let best = -Infinity;
        let sum = 0;
        let cells = 0;
        for (let y = Math.max(0, row * window.strideY - top); y < Math.min(inRows, row * window.strideY - top + high); y++) {
          for (let x = Math.max(0, column * window.strideX - left); x < Math.min(inColumns, column * window.strideX - left + wide); x++) {
            const value = data[(y * inColumns + x) * channels + channel]!;
            best = Math.max(best, value);
            sum += value;
            cells++;
          }
        }
        result[to++] = largest ? best : sum / cells;
      }
    }
  }
  return activate(result, window.activation);
}

function enlarge({ data, shape: inShape }: Tensor, shape: number[], alignCorners: boolean, halfPixels: boolean) {
  const [, inRows, inColumns, channels] = inShape as [number, number, number, number];
  const [, rows, columns] = shape as [number, number, number];
  const position = (index: number, output: number, input: number) => {
    const scale = alignCorners && output > 1 ? (input - 1) / (output - 1) : input / output;
    const exact = Math.max(0, halfPixels ? (index + 0.5) * scale - 0.5 : index * scale);
    const first = Math.min(input - 1, Math.floor(exact));
    return { first, second: Math.min(input - 1, first + 1), share: exact - first };
  };
  const result = new Float32Array(count(shape));
  let to = 0;
  for (let row = 0; row < rows; row++) {
    const y = position(row, rows, inRows);
    for (let column = 0; column < columns; column++) {
      const x = position(column, columns, inColumns);
      for (let channel = 0; channel < channels; channel++) {
        const at = (r: number, c: number) => data[(r * inColumns + c) * channels + channel]!;
        const upper = at(y.first, x.first) * (1 - x.share) + at(y.first, x.second) * x.share;
        const lower = at(y.second, x.first) * (1 - x.share) + at(y.second, x.second) * x.share;
        result[to++] = upper * (1 - y.share) + lower * y.share;
      }
    }
  }
  return result;
}

// Adds or multiplies two pictures. The second may be one value per channel.
function combine([a, b]: Tensor[], shape: number[], activation: number, work: (a: number, b: number) => number) {
  const [large, small] = a!.data.length >= b!.data.length ? [a!, b!] : [b!, a!];
  if (small.data.length !== large.data.length && small.data.length !== large.shape.at(-1) && small.data.length !== 1) {
    throw new Error("The model combines two shapes that do not fit");
  }
  const result = new Float32Array(count(shape));
  for (let i = 0; i < result.length; i++) result[i] = work(large.data[i]!, small.data[i % small.data.length]!);
  return activate(result, activation);
}

function pad({ data, shape: inShape }: Tensor, amounts: Float32Array, shape: number[]) {
  const result = new Float32Array(count(shape));
  const [, inRows, inColumns, inChannels] = inShape as [number, number, number, number];
  const [, , columns, channels] = shape as [number, number, number, number];
  const [top, left, front] = [amounts[2]!, amounts[4]!, amounts[6]!];
  for (let row = 0; row < inRows; row++) {
    for (let column = 0; column < inColumns; column++) {
      const from = (row * inColumns + column) * inChannels;
      result.set(data.subarray(from, from + inChannels), ((row + top) * columns + column + left) * channels + front);
    }
  }
  return result;
}

function join(inputs: Tensor[], shape: number[], axis: number) {
  const result = new Float32Array(count(shape));
  const place = axis < 0 ? axis + shape.length : axis;
  const blocks = count(shape.slice(0, place));
  const blockLength = result.length / blocks;
  let offset = 0;
  for (const { data } of inputs) {
    const length = data.length / blocks;
    for (let block = 0; block < blocks; block++) {
      result.set(data.subarray(block * length, (block + 1) * length), block * blockLength + offset);
    }
    offset += length;
  }
  return result;
}

const each = (work: (value: number) => number): Step => ([input]) => input!.data.map(work);

function readStep(code: number, operator: Table, shape: number[]): Step {
  const options = operator.table(4);
  const byte = (field: number) => options?.byte(field) ?? 0;
  const int = (field: number) => options?.int(field) ?? 0;
  const window = (activation: number): Window => ({
    padding: byte(0),
    strideX: int(1),
    strideY: int(2),
    activation: byte(activation),
  });
  switch (code) {
    case 0:
      return (inputs) => combine(inputs, shape, byte(0), (a, b) => a + b);
    case 1:
      return ([input]) => pool(input!, shape, window(5), int(3), int(4), false);
    case 2:
      return (inputs) => join(inputs, shape, int(0));
    case 3:
      return (inputs) => convolve(inputs, shape, window(3));
    case 4:
      return (inputs) => convolveEach(inputs, shape, window(4));
    case 14:
      return each((value) => 1 / (1 + Math.exp(-value)));
    case 17:
      return ([input]) => pool(input!, shape, window(5), int(3), int(4), true);
    case 18:
      return (inputs) => combine(inputs, shape, byte(0), (a, b) => a * b);
    case 19:
      return each((value) => Math.max(0, value));
    case 6: // these only change how the numbers are stored
    case 22:
      return ([input]) => input!.data;
    case 23:
      return ([input]) => enlarge(input!, shape, byte(2) !== 0, byte(3) !== 0);
    case 32: {
      // The only custom step in our models: "Convolution2DTransposeBias".
      const custom = operator.bytes(5)!;
      const [padding, strideX, strideY] = [0, 4, 8].map((at) => custom.getInt32(at, true)) as [number, number, number];
      // It counts from 1, the normal steps count from 0.
      return (inputs) => spread(inputs, shape, { padding: padding - 1, strideX, strideY, activation: 0 });
    }
    case 34:
      return ([input, amounts]) => pad(input!, amounts!.data, shape);
    case 117:
      return each((value) => (value * Math.min(6, Math.max(0, value + 3))) / 6);
    default:
      throw new Error(`The model uses step ${code}, which we do not know`);
  }
}

export function readModel(file: ArrayBuffer): Model {
  const root = Table.root(new DataView(file));
  const buffers = root.tables(4);
  // Newer files keep the number in field 3, older ones in field 0.
  const codes = root.tables(1).map((entry) => Math.max(entry.byte(0), entry.int(3)));
  const graph = root.tables(2)[0]!;
  const tensors = graph.tables(0).map((tensor) => {
    const bytes = buffers[tensor.int(2)]?.bytes(0);
    return {
      shape: tensor.ints(0),
      data: bytes && bytes.byteLength > 0 ? readNumbers(bytes, tensor.byte(1)) : null,
    };
  });
  const steps = graph.tables(3).map((operator) => {
    const output = operator.ints(2)[0]!;
    return {
      inputs: operator.ints(1).filter((index) => index >= 0),
      output,
      work: readStep(codes[operator.int(0)]!, operator, tensors[output]!.shape),
    };
  });
  const [input] = graph.ints(1);
  const outputs = graph.ints(2);

  return {
    run(numbers) {
      const values = tensors.map(({ data }) => data);
      values[input!] = numbers;
      const lastUse = new Map(steps.flatMap(({ inputs }, at) => inputs.map((index) => [index, at] as const)));
      steps.forEach(({ inputs, output, work }, at) => {
        values[output] = work(inputs.map((index) => ({ data: values[index]!, shape: tensors[index]!.shape })));
        // Free what no later step needs, because old phones have little memory.
        for (const index of inputs) if (lastUse.get(index) === at && !outputs.includes(index)) values[index] = null;
      });
      return outputs.map((index) => values[index]!);
    },
  };
}
