// const jwt =
//   require("jsonwebtoken");

// module.exports =
//   (req, res, next) => {

//     try {

//       const token =
//         req.headers.authorization
//         ?.split(" ")[1];

//       if (!token) {
//         return res.status(401).json({
//           error:
//             "No token provided"
//         });
//       }

//       const decoded =
//         jwt.verify(
//           token,
//           process.env.JWT_SECRET
//         );

//       req.admin = decoded;

//       next();

//     } catch (err) {

//       return res.status(401).json({
//         error:
//           "Unauthorized"
//       });

//     }
// };


const jwt = require("jsonwebtoken");

module.exports = (req, res, next) => {

    try {

        const token =
            req.headers.authorization
                ?.split(" ")[1];

        if (!token) {
            return res.status(401).json({
                error: "No token provided"
            });
        }

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        if (decoded.type !== "admin") {
            return res.status(403).json({
                error: "Admin access required"
            });
        }

        req.admin = decoded;

        next();

    } catch (err) {

        return res.status(401).json({
            error: "Unauthorized"
        });
    }
};