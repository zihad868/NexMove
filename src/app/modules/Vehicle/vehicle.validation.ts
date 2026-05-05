import { z } from 'zod';

const create = z.object({
  body: z.object({
    carBrand: z.string({
      required_error: 'Car brand is required',
    }),
    carModel: z.string({
      required_error: 'Car model is required',
    }),
    yearOfManufature: z.number({
      required_error: 'Year of manufacture is required',
    }),
    VIN: z.string({
      required_error: 'VIN is required',
    }),
    licencePlateNumber: z.string({
      required_error: 'Licence plate number is required',
    }),
    vehicleType: z.string({
      required_error: 'Vehicle type is required',
    }),
    transsmissionType: z.string({
      required_error: 'Transmission type is required',
    }),
    fuelType: z.string({
      required_error: 'Fuel type is required',
    }),
    seatingCapacity: z.number({
      required_error: 'Seating capacity is required',
    }),
    cargoSpace: z.string({
      required_error: 'Cargo space is required',
    }),
    rentalperDay: z.number({
      required_error: 'Rental per day is required',
    }),
    minimumRentalDuraton: z.number({
      required_error: 'Minimum rental duration is required',
    }),
    lateReturnFee: z.number({
      required_error: 'Late return fee is required',
    }),
    securityDeposit: z.number({
      required_error: 'Security deposit is required',
    }),
    avalibilityStatus: z.boolean().optional(),
    Extrafeature: z.array(z.string()).optional(),
    thumbnail: z.string().optional(),
    content: z.string({
      required_error: 'Content is required',
    }),
    vehiclePictures: z.array(z.string()).optional(),
    performanceContent: z.string({
      required_error: 'Performance content is required',
    }),
    performancePictures: z.array(z.string()).optional(),
    functionalityContent: z.string({
      required_error: 'Functionality content is required',
    }),
    functionalityPictures: z.array(z.string()).optional(),
    childSeatPrice: z.number().optional(),
    dashCamPrice: z.number().optional(),
    cleaningFee: z.number().optional(),
    petFriendlyFee: z.number().optional(),
  }),
});

const update = z.object({
  body: z.object({
    carBrand: z.string().optional(),
    carModel: z.string().optional(),
    yearOfManufature: z.number().optional(),
    VIN: z.string().optional(),
    licencePlateNumber: z.string().optional(),
    vehicleType: z.string().optional(),
    transsmissionType: z.string().optional(),
    fuelType: z.string().optional(),
    seatingCapacity: z.number().optional(),
    cargoSpace: z.string().optional(),
    rentalperDay: z.number().optional(),
    minimumRentalDuraton: z.number().optional(),
    lateReturnFee: z.number().optional(),
    securityDeposit: z.number().optional(),
    avalibilityStatus: z.boolean().optional(),
    Extrafeature: z.array(z.string()).optional(),
    thumbnail: z.string().optional(),
    content: z.string().optional(),
    vehiclePictures: z.array(z.string()).optional(),
    performanceContent: z.string().optional(),
    performancePictures: z.array(z.string()).optional(),
    functionalityContent: z.string().optional(),
    functionalityPictures: z.array(z.string()).optional(),
    childSeatPrice: z.number().optional(),
    dashCamPrice: z.number().optional(),
    cleaningFee: z.number().optional(),
    petFriendlyFee: z.number().optional(),
  }),
});

export const VehicleValidation = {
  create,
  update,
};
