// Company logo in the header of the admin pages.
// logo-header.png is logo.png without its wide empty border and in a
// smaller size, so that the small words stay sharp.

import logo from "../assets/logo-header.png";

export default function CompanyLogo() {
    return (
        <img
            src={logo}
            alt="Statcon Energiaa: Inspire, Innovate, Implement"
            className="box-border h-14 w-auto shrink-0 rounded-lg bg-white px-1.5 py-1 sm:h-22 sm:px-2.5"
        />
    );
}
